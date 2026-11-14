"use client";

import { useEffect, useState } from "react";
import { ja } from "@/lib/copy/ja";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { ensureAnonymousSession } from "@/lib/supabase/session";

export function AnonymousSession() {
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    ensureAnonymousSession().catch(() => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [attempt]);

  if (!failed) return null;

  return (
    <div className="session-error" role="alert">
      <p>{ja.connection.failed}</p>
      <button type="button" onClick={() => {
        setFailed(false);
        setAttempt((value) => value + 1);
      }}>{ja.connection.retry}</button>
    </div>
  );
}
