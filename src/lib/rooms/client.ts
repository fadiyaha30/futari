"use client";

import { z } from "zod";
import { createClient } from "@/lib/supabase/browser";
import { ensureAnonymousSession } from "@/lib/supabase/session";
import { TeacherName } from "./teacher-name";
import { Pin, RoomId, Room, ROOM_COLUMNS } from "./model";

export async function createRoom(): Promise<string> {
  await ensureAnonymousSession();
  const { data, error } = await createClient().rpc("create_room");
  if (error) throw error;
  const rows = z.array(z.object({ out_room_id: RoomId, out_pin: Pin })).length(1).parse(data);
  return rows[0].out_room_id;
}

export async function joinRoom(pin: string): Promise<string> {
  Pin.parse(pin);
  await ensureAnonymousSession();
  const { data, error } = await createClient().rpc("join_room", { p_pin: pin });
  if (error) throw error;
  return RoomId.parse(data);
}

export async function readRoom(id: string): Promise<Room> {
  RoomId.parse(id);
  const { data, error } = await createClient().from("rooms").select(ROOM_COLUMNS).eq("id", id).single();
  if (error) throw error;
  return Room.parse(data);
}

export async function saveTeacherName(roomId: string, name: string): Promise<string> {
  const { data, error } = await createClient().rpc("set_room_teacher_name", { p_room_id: RoomId.parse(roomId), p_name: TeacherName.parse(name) });
  if (error) throw error;
  return TeacherName.parse(data);
}
