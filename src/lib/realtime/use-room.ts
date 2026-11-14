"use client";

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/browser";
import { ensureAnonymousSession } from "@/lib/supabase/session";
import { toGuestView, type HostState } from "@/lib/game/host";
import { CHANNEL, EVENT, GuestAction, ViewMessage, type GuestView } from "@/lib/game/protocol";
import { readRoom } from "@/lib/rooms/client";
import { hasPeer, initialLobby, isMember, LobbySnapshot, type Role, type Room } from "@/lib/rooms/model";

type Screen = {
  room: Room | null;
  view: GuestView | null;
  peer: boolean;
  ready: boolean;
  error: "unavailable" | "connection" | null;
};
const empty: Screen = { room: null, view: null, peer: false, ready: false, error: null };

/** Phase 2 transport: private Presence, lobby views, hello and room closing.
 * Round payloads are never queried here. Host snapshots are read only by Sensei.
 */
export function useRoom(roomId: string, role: Role) {
  const [screen, setScreen] = useState<Screen>(empty);
  const [attempt, setAttempt] = useState(0);
  const [closing, setClosing] = useState(false);
  const closeRef = useRef<(() => Promise<void>) | null>(null);
  const closeLocked = useRef(false);

  useEffect(() => {
    let disposed = false;
    let channel: RealtimeChannel | undefined;
    let hostState: HostState | undefined;
    let currentRoom: Room;
    let seq = -1;
    let syncVersion = 0;
    let client: ReturnType<typeof createClient>;
    const update = (change: Partial<Screen>) => {
      if (!disposed) setScreen((previous) => ({ ...previous, ...change }));
    };
    // Everything broadcast or persisted in guest_view is a host projection.
    const broadcast = async () => {
      if (!hostState || !channel) return;
      return channel.send({ type: "broadcast", event: EVENT.view, payload: { seq, view: toGuestView(hostState) } });
    };

    async function persistHost(closed: boolean) {
      if (!hostState) throw new Error("Host state unavailable");
      const snapshot = await client.from("room_snapshots").upsert({ room_id: roomId, host_state: hostState, updated_at: new Date().toISOString() });
      if (snapshot.error) throw snapshot.error;
      const changed = await client.from("rooms").update({
        guest_view: toGuestView(hostState), view_seq: seq,
        ...(closed ? { status: "closed" } : {}),
      }).eq("id", roomId).eq("host_id", currentRoom.host_id).select("id").single();
      if (changed.error) throw changed.error;
    }

    async function start() {
      update(empty);
      client = createClient();
      const session = await ensureAnonymousSession();
      if (disposed) return;
      try {
        currentRoom = await readRoom(roomId);
        if (!isMember(currentRoom, session.user.id, role) || Date.parse(currentRoom.expires_at) <= Date.now()) {
          throw new Error("Room unavailable");
        }
      } catch {
        update({ error: "unavailable" });
        return;
      }
      if (disposed) return;
      seq = currentRoom.view_seq;
      update({ room: currentRoom, view: currentRoom.guest_view });
      if (currentRoom.status === "closed") {
        update({ ready: true });
        return;
      }

      if (role === "sensei") {
        const snapshot = await client.from("room_snapshots").select("host_state").eq("room_id", roomId).maybeSingle();
        if (snapshot.error) throw snapshot.error;
        if (disposed) return;
        hostState = snapshot.data ? LobbySnapshot.parse(snapshot.data.host_state) : initialLobby();
        if (!snapshot.data) {
          seq += 1;
          await persistHost(false);
        }
        update({ view: toGuestView(hostState) });
      }
      if (disposed) return;
      await client.realtime.setAuth();
      if (disposed) return;

      channel = client.channel(CHANNEL(roomId), {
        config: { private: true, broadcast: { ack: true }, presence: { key: `${session.user.id}:${crypto.randomUUID()}` } },
      });
      channel.on("presence", { event: "sync" }, async () => {
        const version = ++syncVersion;
        // The host's initial row predates guest_id. Refresh membership before
        // interpreting untrusted presence metadata as the other participant.
        try {
          const latest = await readRoom(roomId);
          if (disposed || version !== syncVersion || !channel) return;
          currentRoom = latest;
          update({ room: latest, peer: hasPeer(channel.presenceState(), latest, role) });
        } catch {
          update({ error: "connection" });
        }
      });
      if (role === "sensei") {
        channel.on("broadcast", { event: EVENT.action }, ({ payload }) => {
          const action = GuestAction.safeParse(payload);
          if (disposed || !action.success || action.data.type !== "hello") return;
          void broadcast().catch(() => update({ error: "connection" }));
        });
      } else {
        channel.on("broadcast", { event: EVENT.view }, ({ payload }) => {
          const message = ViewMessage.safeParse(payload);
          if (disposed || !message.success || message.data.seq <= seq) return;
          seq = message.data.seq;
          update({ view: message.data.view });
        });
      }

      channel.subscribe(async (status) => {
        if (disposed || !channel) return;
        if (status !== "SUBSCRIBED") {
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            update({ ready: false, peer: false, error: "connection" });
          }
          return;
        }
        try {
          const tracked = await channel.track({ role, user_id: session.user.id });
          if (tracked !== "ok") throw new Error("Presence unavailable");
          if (disposed) return;
          if (role === "sensei") await broadcast();
          else await channel.send({ type: "broadcast", event: EVENT.action, payload: { type: "hello" } });
          update({ ready: true, error: null });
        } catch {
          update({ error: "connection" });
        }
      });

      if (role === "sensei") {
        closeRef.current = async () => {
          if (!hostState || disposed) return;
          hostState = { ...hostState, stage: "ended" };
          seq += 1;
          // Broadcast first per the protocol; persist even if delivery fails.
          try { await broadcast(); } catch { /* Guest restores from the row. */ }
          await persistHost(true);
          currentRoom = { ...currentRoom, status: "closed" };
          update({ room: currentRoom, view: toGuestView(hostState), error: null });
        };
      }
    }

    void start().catch(() => update({ error: "connection" }));
    return () => {
      disposed = true;
      closeRef.current = null;
      if (channel) void client.removeChannel(channel);
    };
  }, [roomId, role, attempt]);

  async function close() {
    if (!closeRef.current || closeLocked.current) return;
    closeLocked.current = true;
    setClosing(true);
    try {
      await closeRef.current();
    } catch {
      setScreen((previous) => ({ ...previous, error: "connection" }));
    } finally {
      closeLocked.current = false;
      setClosing(false);
    }
  }

  return { ...screen, closing, close, retry: () => setAttempt((value) => value + 1) };
}
