import { describe, expect, it } from "vitest";
import { hasPeer, initialLobby, isMember, joinError, LobbySnapshot, Pin, Room } from "./model";
import { toGuestView } from "../game/host";

const host = "a024645b-08cd-4be6-92e6-e0475a707ae1";
const guest = "14eabecf-6a49-4445-b76f-fcb764201181";
const outsider = "2b682d70-1c5f-4a68-99b7-bfa0f830936e";
const room = Room.parse({ id: "b96351ee-6aa3-4441-a7cf-95feafbddc77", pin: "0042", host_id: host, guest_id: guest, status: "active", guest_view: toGuestView(initialLobby()), view_seq: 1, expires_at: "2026-11-15T00:00:00Z" });

describe("room boundaries", () => {
  it("preserves leading-zero PINs and rejects incomplete or nonnumeric PINs", () => {
    expect(Pin.parse("0042")).toBe("0042");
    for (const pin of ["123", "12345", "１２３４", "1e03", " 042"]) expect(Pin.safeParse(pin).success).toBe(false);
  });

  it("maps only known RPC errors to specific messages", () => {
    expect(joinError({ code: "P0002" })).toBe("notFound");
    expect(joinError({ message: "room is full" })).toBe("full");
    expect(joinError({ message: "cannot join your own room" })).toBe("ownRoom");
    expect(joinError({ message: "Network error" })).toBe("failed");
  });

  it("requires the signed-in user to own the requested role", () => {
    expect(isMember(room, host, "sensei")).toBe(true);
    expect(isMember(room, guest, "seito")).toBe(true);
    expect(isMember(room, host, "seito")).toBe(false);
    expect(isMember(room, guest, "sensei")).toBe(false);
    expect(isMember(room, outsider, "seito")).toBe(false);
  });

  it("ignores malformed, self, wrong-role and nonmember Presence", () => {
    const state = { first: [{ role: "seito", user_id: outsider }, { role: "sensei", user_id: guest }, { role: "seito", user_id: host }, { role: "seito" }, null] };
    expect(hasPeer(state, room, "sensei")).toBe(false);
    expect(hasPeer({ ...state, second: [{ role: "seito", user_id: guest }] }, room, "sensei")).toBe(true);
    expect(hasPeer({ first: [{ role: "sensei", user_id: host }] }, room, "seito")).toBe(true);
    expect(hasPeer({ first: [{ role: "seito", user_id: guest }] }, { ...room, guest_id: null }, "sensei")).toBe(false);
  });

  it("restores supported host snapshots without exposing them in the guest view", () => {
    const restored = LobbySnapshot.parse(initialLobby());
    expect(toGuestView(restored)).toEqual({ kind: "lobby" });
    expect(LobbySnapshot.safeParse({ ...initialLobby(), stage: "unknown" }).success).toBe(false);
    expect(Room.safeParse({ ...room, guest_view: { kind: "unknown" } }).success).toBe(false);
  });
});
