"use client";

import { useRef, useState } from "react";
import { TeacherName } from "@/lib/rooms/teacher-name";
import { ja } from "@/lib/copy/ja";

export function TeacherNameForm({ save, ready, close }: { save: (name: string) => Promise<void>; ready: boolean; close: () => void }) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked.current || !ready) return;
    const result = TeacherName.safeParse(name);
    if (!result.success) { setError(ja.room.nameError); return; }
    locked.current = true; setBusy(true); setError("");
    try { await save(result.data); }
    catch { setError(ja.room.nameSaveError); }
    finally { locked.current = false; setBusy(false); }
  }
  return <form className="teacher-name-form" onSubmit={submit} aria-busy={busy}>
    <h1>{ja.room.nameTitle}</h1>
    <label htmlFor="teacher-name">{ja.room.nameLabel}</label>
    <input id="teacher-name" autoComplete="off" maxLength={40} placeholder={ja.room.namePlaceholder} value={name} disabled={busy} onChange={event => { setName(event.target.value); setError(""); }} aria-describedby="teacher-name-hint" aria-invalid={Boolean(error)} />
    <p id="teacher-name-hint">{ja.room.nameHint}</p>
    {error && <p className="room-error" role="alert">{error}</p>}
    <button className="primary" type="submit" disabled={!ready || busy}>{busy ? ja.room.nameSaving : ja.room.nameSave}</button>
    <button className="secondary" type="button" disabled={!ready || busy} onClick={close}>{ja.room.closeRoom}</button>
  </form>;
}
