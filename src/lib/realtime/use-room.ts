"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { z } from "zod";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/browser";
import { ensureAnonymousSession } from "@/lib/supabase/session";
import { toGuestView, type HostState, type GameNo } from "@/lib/game/host";
import { committedHostReducer, gameOfState, HostSession, HostSnapshot, type Commit, type HostCommand } from "@/lib/game/session";
import { CHANNEL, EVENT, GuestAction, GuestView, type ViewMessage } from "@/lib/game/protocol";
import { reconcileGuestView } from "./guest-view";
import { readRoom, saveTeacherName } from "@/lib/rooms/client";
import { nextApprovedRound } from "@/lib/rooms/rounds";
import { hasPeer, initialLobby, isMember, type Role, type Room } from "@/lib/rooms/model";

type Screen = { room: Room | null; view: GuestView | null; viewSeq: number; peer: boolean; ready: boolean; error: "unavailable" | "connection" | null; noMore: boolean; refreshError: boolean };
const empty: Screen = { room: null, view: null, viewSeq: -1, peer: false, ready: false, error: null, noMore: false, refreshError: false };
const SavedSession = z.object({ host_state: HostSnapshot.nullable(), seq: z.number().int().nonnegative(), guest_view: GuestView, status: z.enum(["open", "active", "closed"]) });
type HostRequest = HostCommand | { type: "next"; game?: GameNo };

export function useRoom(roomId: string, role: Role) {
  const [screen, setScreen] = useState<Screen>(empty);
  const [hostState, dispatchHost] = useReducer(committedHostReducer, null);
  const [attempt, setAttempt] = useState(0);
  const [working, setWorking] = useState(false);
  const [workingAction, setWorkingAction] = useState<HostCommand["type"] | "next" | null>(null);
  const [pending, setPending] = useState(false);
  const pendingRound = useRef<number | null>(null);
  const locked = useRef(false);
  const commands = useRef<{
    host: (command: HostRequest) => Promise<void>;
    send: (action: GuestAction) => Promise<void>;
    name: (name: string) => Promise<void>;
  } | null>(null);

  useEffect(() => {
    let disposed = false;
    let channel: RealtimeChannel | undefined;
    let controller: HostSession | undefined;
    let currentRoom: Room;
    let seq = -1;
    let syncVersion = 0;
    let client: ReturnType<typeof createClient>;
    const update = (change: Partial<Screen>) => {
      if (!disposed) setScreen((previous) => ({ ...previous, ...change }));
    };
    const receive = (payload: unknown, authoritativeSnapshot = false) => {
      if (disposed) return;
      const message = reconcileGuestView(payload, seq, pendingRound.current, authoritativeSnapshot);
      if (!message) return;
      seq = message.seq;
      const view = message.view;
      pendingRound.current = null;
      setPending(false);
      update({ view, viewSeq: seq });
    };
    const publish = async (message: ViewMessage) => {
      if (disposed || !channel) return;
      const result = await channel.send({ type: "broadcast", event: EVENT.view, payload: message });
      if (result !== "ok") throw new Error("View delivery failed");
    };
    const persist = async (commit: Commit) => {
      const { data, error } = await client.rpc("save_host_session", {
        p_room_id: roomId, p_expected_seq: commit.expectedSeq,
        p_host_state: commit.state, p_guest_view: commit.view,
        p_round_id: commit.result?.roundId ?? null, p_game: commit.result?.game ?? null,
        p_result: commit.result ? { view: commit.result.view } : null,
      });
      if (error) throw error;
      return z.number().int().nonnegative().parse(data);
    };

    // Presence events are not the only opportunity to repair membership: the
    // learner handshake and a foreground/online return also refresh the room.
    async function refreshRoom() {
      if (disposed || !channel) return;
      const version = ++syncVersion;
      try {
        const latest = await readRoom(roomId);
        if (disposed || version !== syncVersion || !channel) return;
        // A slow metadata read must not roll back a newer local game commit.
        currentRoom = currentRoom.view_seq > latest.view_seq
          ? { ...latest, view_seq: currentRoom.view_seq, guest_view: currentRoom.guest_view, status: currentRoom.status }
          : latest;
        update({ room: currentRoom, peer: hasPeer(channel.presenceState(), currentRoom, role), refreshError: false });
        if (role === "seito") receive({ seq: latest.view_seq, view: latest.guest_view }, true);
      } catch {
        if (!disposed && version === syncVersion) update({ refreshError: true });
      }
    }
    const recover = () => {
      if (disposed || !channel || document.visibilityState !== "visible") return;
      void refreshRoom();
      // Let a teacher whose earlier presence refresh failed repair its side too.
      if (role === "seito") void commands.current?.send({ type: "hello" }).catch(() => update({ error: "connection" }));
    };
    document.addEventListener("visibilitychange", recover);
    window.addEventListener("online", recover);

    async function start() {
      update(empty);
      dispatchHost(null);
      pendingRound.current = null;
      setPending(false);
      client = createClient();
      const identity = await ensureAnonymousSession();
      if (disposed) return;
      try {
        currentRoom = await readRoom(roomId);
        if (!isMember(currentRoom, identity.user.id, role) || Date.parse(currentRoom.expires_at) <= Date.now()) throw new Error("Room unavailable");
      } catch {
        update({ error: "unavailable" });
        return;
      }
      if (disposed) return;
      receive({ seq: currentRoom.view_seq, view: currentRoom.guest_view });
      update({ room: currentRoom });
      if (currentRoom.status === "closed") { update({ ready: true }); return; }

      if (role === "sensei") {
        const { data, error } = await client.rpc("read_host_session", { p_room_id: roomId });
        if (error) throw error;
        const saved = SavedSession.parse(data);
        if (disposed) return;
        const state: HostState = saved.host_state ?? initialLobby();
        let savedSeq = saved.seq;
        if (!saved.host_state) savedSeq = await persist({ state, view: toGuestView(state), expectedSeq: saved.seq, result: null });
        if (disposed) return;
        const committed = (next: HostState, nextSeq: number) => {
          if (disposed) return;
          seq = nextSeq;
          dispatchHost(next);
          currentRoom = { ...currentRoom, view_seq: nextSeq, guest_view: toGuestView(next), ...(next.stage === "ended" ? { status: "closed" } : {}) };
          update({ room: currentRoom, view: toGuestView(next), viewSeq: nextSeq, noMore: false });
        };
        controller = new HostSession(state, savedSeq, persist, publish, committed);
        committed(state, savedSeq);
      }
      if (disposed) return;
      await client.realtime.setAuth();
      if (disposed) return;
      channel = client.channel(CHANNEL(roomId), { config: {
        private: true, broadcast: { ack: true }, presence: { key: `${identity.user.id}:${crypto.randomUUID()}` },
      } });
      channel.on("presence", { event: "sync" }, () => { void refreshRoom(); });
      if (role === "sensei") {
        channel.on("broadcast", { event: EVENT.action }, ({ payload }) => {
          const action = GuestAction.safeParse(payload);
          if (disposed || !action.success || !controller) return;
          const operation = action.data.type === "hello"
            ? Promise.all([refreshRoom(), controller.hello()])
            : controller.enqueue({ type: "guest", action: action.data });
          void operation.catch(() => update({ error: "connection" }));
        });
      } else channel.on("broadcast", { event: EVENT.view }, ({ payload }) => receive(payload));

      commands.current = {
        name: async (name) => {
          if (role !== "sensei" || disposed) throw new Error("Not the room host");
          const saved = await saveTeacherName(roomId, name);
          if (disposed) return;
          // Reads started before this save may still contain the previous name.
          ++syncVersion;
          currentRoom = { ...currentRoom, teacher_name: saved };
          update({ room: currentRoom });
        },
        host: async (command) => {
          if (!controller || role !== "sensei" || disposed) return;
          if (command.type === "next") {
            await controller.enqueue(async (state) => {
              if (disposed || !["lobby", "g1.result", "g2.speak", "g3.result"].includes(state.stage)) return null;
              const game = state.stage === "lobby" ? command.game : gameOfState(state);
              if (!game) return null;
              const row = await nextApprovedRound(game, state.played);
              if (disposed) return null;
              if (!row) { update({ noMore: true }); return null; }
              return { type: "round", row };
            });
          } else await controller.enqueue(command);
        },
        send: async (action) => {
          if (!channel || disposed || role !== "seito") return;
          const result = await channel.send({ type: "broadcast", event: EVENT.action, payload: GuestAction.parse(action) });
          if (result !== "ok") throw new Error("Action delivery failed");
        },
      };
      channel.subscribe(async (status) => {
        if (disposed || !channel) return;
        if (status !== "SUBSCRIBED") {
          if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status)) update({ ready: false, peer: false, error: "connection" });
          return;
        }
        try {
          if (await channel.track({ role, user_id: identity.user.id }) !== "ok") throw new Error("Presence unavailable");
          if (disposed) return;
          await refreshRoom();
          if (disposed) return;
          if (controller) await controller.hello();
          else await commands.current?.send({ type: "hello" });
          update({ ready: true, error: null });
        } catch { update({ error: "connection" }); }
      });
    }
    void start().catch(() => update({ error: "connection" }));
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", recover);
      window.removeEventListener("online", recover);
      commands.current = null;
      if (channel) void client.removeChannel(channel);
    };
  }, [roomId, role, attempt]);

  async function host(command: HostRequest) {
    if (!commands.current || locked.current || !screen.ready) return;
    locked.current = true;
    setWorking(true);
    setWorkingAction(command.type);
    try { await commands.current.host(command); }
    catch { setScreen((previous) => ({ ...previous, error: "connection" })); }
    finally { locked.current = false; setWorking(false); setWorkingAction(null); }
  }
  async function submit(choice: number | number[]) {
    const view = screen.view;
    if (role !== "seito" || !screen.ready || !screen.peer || !commands.current || (view?.kind !== "g1.choose" && view?.kind !== "g3.choose") || pendingRound.current === view.round) return;
    let action: GuestAction;
    if (view.kind === "g1.choose" && typeof choice === "number") action = { type: "g1.submit", round: view.round, viewSeq: screen.viewSeq, choice };
    else if (view.kind === "g3.choose" && Array.isArray(choice)) action = { type: "g3.submit", round: view.round, viewSeq: screen.viewSeq, choices: choice };
    else return;
    pendingRound.current = view.round;
    setPending(true);
    try { await commands.current.send(action); }
    catch {
      pendingRound.current = null;
      setPending(false);
      setScreen((previous) => ({ ...previous, error: "connection" }));
    }
  }
  return {
    setTeacherName: async (name: string) => {
      if (!commands.current || role !== "sensei") throw new Error("Room is not ready");
      await commands.current.name(name);
    },
    ...screen, error: screen.error ?? (screen.refreshError ? "connection" : null), canSubmit: screen.ready && screen.peer, hostState, working, workingAction, pending, submit,
    next: () => host({ type: "next" }), start: (game: GameNo) => host({ type: "next", game }),
    pickGrammar: (id: string) => host({ type: "g2.grammar", id }),
    pickVocab: (id: string) => host({ type: "g2.vocab", id }),
    sendPair: () => host({ type: "g2.send" }), tryAgain: () => host({ type: "g2.retry" }),
    lobby: () => host({ type: "lobby" }),
    close: () => host({ type: "end" }), retry: () => setAttempt((value) => value + 1),
  };
}
