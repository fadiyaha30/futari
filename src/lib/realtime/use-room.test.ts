import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initialLobby, type Room } from "../rooms/model";

const harness = vi.hoisted(() => ({
  effects: [] as Array<() => void | (() => void)>,
  updates: [] as unknown[], screen: null as Record<string, unknown> | null,
  readRoom: vi.fn(), saveTeacherName: vi.fn(), client: vi.fn(), identity: vi.fn(),
}));
vi.mock("react", () => ({
  useEffect: (effect: () => void | (() => void)) => { harness.effects.push(effect); },
  useState: (initial: unknown) => {
    if (typeof initial === "object" && initial !== null && "viewSeq" in initial) {
      harness.screen ??= initial as Record<string, unknown>;
      return [harness.screen, (value: (previous: Record<string, unknown>) => Record<string, unknown>) => {
        harness.screen = value(harness.screen!); harness.updates.push(harness.screen);
      }];
    }
    return [initial, vi.fn()];
  },
  useReducer: () => [null, vi.fn()], useRef: (current: unknown) => ({ current }),
}));
vi.mock("@/lib/supabase/browser", () => ({ createClient: harness.client }));
vi.mock("@/lib/supabase/session", () => ({ ensureAnonymousSession: harness.identity }));
vi.mock("@/lib/rooms/client", () => ({ readRoom: harness.readRoom, saveTeacherName: harness.saveTeacherName }));
vi.mock("@/lib/rooms/rounds", () => ({ nextApprovedRound: vi.fn() }));
// Run the hook effect with controlled React setters and channel events.
import { useRoom as mountRoom } from "./use-room";

const hostId = "00000000-0000-4000-8000-000000000001";
const guestId = "00000000-0000-4000-8000-000000000002";
const room: Room = {
  id: "00000000-0000-4000-8000-000000000003", pin: "1234", host_id: hostId,
  guest_id: null, teacher_name: "Yuki", status: "open", view_seq: 1,
  guest_view: { kind: "lobby" }, expires_at: "2099-01-01T00:00:00Z",
};
let handlers: Record<string, (message: { payload?: unknown }) => unknown>;
let subscribed: (status: string) => Promise<void>;
let presence: Record<string, unknown[]>;
let doc: EventTarget & { visibilityState: string };
let win: EventTarget;
let cleanup: (() => void) | void;
let channel: { on: ReturnType<typeof vi.fn>; subscribe: ReturnType<typeof vi.fn>; track: ReturnType<typeof vi.fn>; send: ReturnType<typeof vi.fn>; presenceState: () => typeof presence };

beforeEach(() => {
  vi.clearAllMocks(); harness.effects.length = 0; harness.updates.length = 0; harness.screen = null;
  handlers = {}; presence = {};
  doc = Object.assign(new EventTarget(), { visibilityState: "visible" }); win = new EventTarget();
  vi.stubGlobal("document", doc); vi.stubGlobal("window", win);
  channel = {
    on: vi.fn((type, filter, callback) => { handlers[`${type}:${filter.event}`] = callback; return channel; }),
    subscribe: vi.fn(callback => { subscribed = callback; return channel; }),
    track: vi.fn().mockResolvedValue("ok"), send: vi.fn().mockResolvedValue("ok"), presenceState: () => presence,
  };
  harness.readRoom.mockReset().mockResolvedValue({ ...room });
  harness.identity.mockResolvedValue({ user: { id: hostId } });
  harness.client.mockReturnValue({
    rpc: vi.fn().mockResolvedValue({ data: { host_state: initialLobby(), seq: 1, guest_view: { kind: "lobby" }, status: "open" }, error: null }),
    realtime: { setAuth: vi.fn().mockResolvedValue(undefined) }, channel: () => channel, removeChannel: vi.fn(),
  });
});
afterEach(() => { cleanup?.(); cleanup = undefined; vi.unstubAllGlobals(); });

async function connect() {
  mountRoom(room.id, "sensei"); cleanup = harness.effects[0]();
  await vi.waitFor(() => expect(channel.subscribe).toHaveBeenCalled());
  await subscribed("SUBSCRIBED");
}
function learnerJoins() {
  harness.readRoom.mockResolvedValue({ ...room, guest_id: guestId });
  presence = { learner: [{ role: "seito", user_id: guestId }] };
}
function latest() { return harness.updates.at(-1) as { peer?: boolean; room?: Room; error?: string }; }

describe("room membership recovery", () => {
  it("repairs a missed presence event when the learner sends its join handshake", async () => {
    await connect(); expect(latest().peer).not.toBe(true);
    learnerJoins();
    await handlers["broadcast:action"]({ payload: { type: "hello" } });
    await vi.waitFor(() => expect(latest().peer).toBe(true));
    expect(latest().room?.guest_id).toBe(guestId);
    cleanup?.();
  });
  it("recovers on foreground and online return without reloading the teacher", async () => {
    await connect(); learnerJoins();
    doc.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => expect(latest().peer).toBe(true));
    presence = {}; win.dispatchEvent(new Event("online"));
    await vi.waitFor(() => expect(latest().peer).toBe(false));
    cleanup?.();
  });
  it("refreshes membership after subscribing even when no presence callback fires", async () => {
    mountRoom(room.id, "sensei"); cleanup = harness.effects[0]();
    await vi.waitFor(() => expect(channel.subscribe).toHaveBeenCalled());
    learnerJoins(); await subscribed("SUBSCRIBED");
    expect(harness.updates.some(value => (value as { peer?: boolean }).peer === true)).toBe(true);
    cleanup?.();
  });
  it("does not mistake the teacher or a nonmember for the learner", async () => {
    await connect(); learnerJoins();
    presence = { other: [{ role: "seito", user_id: hostId }, { role: "sensei", user_id: guestId }] };
    await handlers["broadcast:action"]({ payload: { type: "hello" } });
    await vi.waitFor(() => expect(harness.readRoom).toHaveBeenCalledTimes(3));
    expect(latest().peer).toBe(false); cleanup?.();
  });
  it("ignores stale reads and removes recovery listeners on unmount", async () => {
    await connect();
    let finish!: (value: Room) => void;
    harness.readRoom.mockImplementationOnce(() => new Promise<Room>(resolve => { finish = resolve; }));
    doc.dispatchEvent(new Event("visibilitychange"));
    learnerJoins(); win.dispatchEvent(new Event("online"));
    await vi.waitFor(() => expect(latest().peer).toBe(true));
    finish(room); await Promise.resolve(); expect(latest().peer).toBe(true);
    cleanup?.(); const count = harness.readRoom.mock.calls.length;
    doc.dispatchEvent(new Event("visibilitychange")); win.dispatchEvent(new Event("online"));
    expect(harness.readRoom).toHaveBeenCalledTimes(count);
  });
  it("clears the visible connection warning after a failed room read recovers", async () => {
    await connect();
    harness.readRoom.mockRejectedValueOnce(new Error("Temporary metadata read failure"));
    await handlers["presence:sync"]({});
    await vi.waitFor(() => expect(mountRoom(room.id, "sensei").error).toBe("connection"));
    learnerJoins();
    await handlers["broadcast:action"]({ payload: { type: "hello" } });
    await vi.waitFor(() => expect(latest().peer).toBe(true));
    expect(mountRoom(room.id, "sensei").error).toBeNull();
  });
  it("does not clear a channel failure merely because a metadata read succeeds", async () => {
    await connect();
    await subscribed("CHANNEL_ERROR");
    learnerJoins();
    doc.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => expect(latest().peer).toBe(true));
    expect(mountRoom(room.id, "sensei").error).toBe("connection");
  });
  it("does not restore an empty teacher name from a read started before the name save", async () => {
    const unnamed = { ...room, teacher_name: null };
    harness.readRoom.mockResolvedValue(unnamed);
    harness.saveTeacherName.mockResolvedValue("Yuki");
    const session = mountRoom(room.id, "sensei");
    cleanup = harness.effects[0]();
    await vi.waitFor(() => expect(channel.subscribe).toHaveBeenCalled());
    await subscribed("SUBSCRIBED");
    let finish!: (value: Room) => void;
    harness.readRoom.mockImplementationOnce(() => new Promise<Room>(resolve => { finish = resolve; }));
    doc.dispatchEvent(new Event("visibilitychange"));
    await session.setTeacherName("Yuki");
    expect(latest().room?.teacher_name).toBe("Yuki");
    finish(unnamed);
    await Promise.resolve();
    await Promise.resolve();
    expect(latest().room?.teacher_name).toBe("Yuki");
    harness.readRoom.mockResolvedValue({ ...room, guest_id: guestId });
    presence = { learner: [{ role: "seito", user_id: guestId }] };
    win.dispatchEvent(new Event("online"));
    await vi.waitFor(() => expect(latest().peer).toBe(true));
  });

});
