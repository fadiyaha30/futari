"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ja } from "@/lib/copy/ja";
import { createRoom } from "@/lib/rooms/client";

export function HomeRoles() {
  const router = useRouter();
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function create() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(false);
    try {
      router.push(`/host/${await createRoom()}`);
    } catch {
      locked.current = false;
      setBusy(false);
      setError(true);
    }
  }

  return <>
    <div className="roles" aria-busy={busy}>
      <button type="button" className="role-card sensei-card" disabled={busy} onClick={create}>
        <span className="role-avatar" aria-hidden="true">{ja.role.sensei}</span>
        <span className="role-name">{ja.role.sensei}</span>
        <span className="role-description">{ja.home.senseiDescription}</span>
        <span className="role-action">{busy ? ja.room.creating : ja.home.createRoom}</span>
      </button>
      <button type="button" className="role-card seito-card" disabled={busy} onClick={() => router.push("/join")}>
        <span className="role-avatar" aria-hidden="true">{ja.role.seito}</span>
        <span className="role-name">{ja.role.seito}</span>
        <span className="role-description">{ja.home.seitoDescription}</span>
        <span className="role-action">{ja.home.joinRoom}</span>
      </button>
    </div>
    {error && <p className="room-error" role="alert">{ja.connection.failed}</p>}
  </>;
}
