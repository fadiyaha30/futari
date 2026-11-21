import { z } from "zod";
import { ReviewItem, GuestView } from "../game/protocol";
import type { HostState } from "../game/host";

export type Role = "sensei" | "seito";
export const RoomId = z.uuid();
export const Pin = z.string().regex(/^\d{4}$/);
export const Room = z.object({
  id: RoomId,
  pin: Pin,
  host_id: z.uuid(),
  guest_id: z.uuid().nullable(),
  teacher_name: z.string().min(1).max(32).nullable().default(null),
  status: z.enum(["open", "active", "closed"]),
  guest_view: GuestView,
  view_seq: z.number().int().nonnegative(),
  expires_at: z.iso.datetime({ offset: true }),
});
export type Room = z.infer<typeof Room>;
export const ROOM_COLUMNS = "id,pin,host_id,guest_id,status,guest_view,view_seq,expires_at,teacher_name";

// Phase 2 restores lobby/closed snapshots only. Unsupported future stages fail
// validation rather than silently replacing an existing session with a lobby.
export const LobbySnapshot = z.object({
  stage: z.enum(["lobby", "ended"]),
  round: z.literal(0),
  log: z.array(z.object({ game: z.union([z.literal(1), z.literal(2), z.literal(3)]), review: z.array(ReviewItem) })),
  played: z.array(z.uuid()),
});

export function initialLobby(): HostState {
  return { stage: "lobby", round: 0, log: [], played: [] };
}

export function joinError(error: { code?: string; message?: string }): "notFound" | "full" | "ownRoom" | "failed" {
  if (error.code === "P0002") return "notFound";
  if (error.message === "room is full") return "full";
  if (error.message === "cannot join your own room") return "ownRoom";
  return "failed";
}

export function isMember(room: Room, userId: string, role: Role) {
  return (role === "sensei" ? room.host_id : room.guest_id) === userId;
}

const Presence = z.object({ role: z.enum(["sensei", "seito"]), user_id: z.uuid() });
export function hasPeer(state: Record<string, unknown[]>, room: Room, role: Role): boolean {
  const peerId = role === "sensei" ? room.guest_id : room.host_id;
  const peerRole = role === "sensei" ? "seito" : "sensei";
  return Object.values(state).flat().some((value) => {
    const result = Presence.safeParse(value);
    return result.success && result.data.role === peerRole && result.data.user_id === peerId;
  });
}
