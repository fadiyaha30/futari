"use client";

import type { Session } from "@supabase/supabase-js";
import { createClient } from "./browser";

let pendingSession: Promise<Session> | undefined;

export function ensureAnonymousSession(): Promise<Session> {
  // Share the in-flight request, including React Strict Mode's repeated effect.
  pendingSession ??= getOrCreateSession().finally(() => {
    pendingSession = undefined;
  });
  return pendingSession;
}

async function getOrCreateSession(): Promise<Session> {
  const client = createClient();
  const existing = await client.auth.getSession();
  if (existing.error) throw existing.error;
  if (existing.data.session) return existing.data.session;

  const created = await client.auth.signInAnonymously();
  if (created.error) throw created.error;
  if (!created.data.session) throw new Error("Anonymous sign-in returned no session.");
  return created.data.session;
}
