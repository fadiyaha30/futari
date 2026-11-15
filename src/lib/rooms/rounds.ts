"use client";
import { z } from "zod";
import { createClient } from "../supabase/browser";
import { RoundRow } from "../game/content";
import type { GameNo } from "../game/host";
import { chooseRoundId } from "../game/selection";

// Only the teacher controller calls this. Content fixtures never enter a client bundle.
export async function nextApprovedRound(game: GameNo, played: string[]) {
  const client = createClient();
  const ids: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client.from("rounds").select("id")
      .eq("game", game).eq("status", "approved").order("id").range(offset, offset + 999);
    if (error) throw error;
    const page = z.array(z.object({ id: z.uuid() })).parse(data);
    ids.push(...page.map((item) => item.id));
    if (page.length < 1000) break;
  }
  const id = chooseRoundId(ids, played);
  if (!id) return null;
  const { data, error } = await client.from("rounds").select("id,game,payload")
    .eq("id", id).eq("status", "approved").single();
  if (error) throw error;
  const row = RoundRow.parse(data);
  if (row.game !== game) throw new Error("Unexpected game");
  return row;
}
