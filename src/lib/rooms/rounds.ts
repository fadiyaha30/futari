"use client";
import { z } from "zod";
import { createClient } from "../supabase/browser";
import { RoundRow } from "../game/content";

// Only the teacher controller calls this. Content fixtures never enter a client bundle.
export async function nextGame1Round(played: string[]) {
  const client = createClient();
  const ids: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await client.from("rounds").select("id")
      .eq("game", 1).eq("status", "approved").order("id").range(offset, offset + 999);
    if (error) throw error;
    const page = z.array(z.object({ id: z.uuid() })).parse(data);
    ids.push(...page.map((item) => item.id));
    if (page.length < 1000) break;
  }
  const used = new Set(played);
  const remaining = ids.filter((id) => !used.has(id));
  if (!remaining.length) return null;
  const id = remaining[Math.floor(Math.random() * remaining.length)];
  const { data, error } = await client.from("rounds").select("id,game,payload")
    .eq("id", id).eq("status", "approved").single();
  if (error) throw error;
  const row = RoundRow.parse(data);
  if (row.game !== 1) throw new Error("Unexpected game");
  return row;
}
