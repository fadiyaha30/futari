"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { RoomShell } from "@/components/room-shell";
import { ja } from "@/lib/copy/ja";
import { joinRoom } from "@/lib/rooms/client";
import { joinError } from "@/lib/rooms/model";

export default function JoinPage() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);

  function edit(next: string) {
    if (locked.current) return;
    setPin(next.replace(/[^0-9]/g, "").slice(0, 4));
    setError("");
  }

  async function join(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pin.length !== 4 || locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      router.push(`/play/${await joinRoom(pin)}`);
    } catch (caught) {
      const kind = joinError(typeof caught === "object" && caught !== null ? caught : {});
      setError(kind === "failed" ? ja.connection.failed : ja.room.errors[kind]);
      locked.current = false;
      setBusy(false);
    }
  }

  return <RoomShell role="seito">
    <form className="room-content join-form" onSubmit={join} aria-busy={busy}>
      <div className="pin-entry">
        <p className="eyebrow">{ja.home.joinRoom}</p>
        <h1>{ja.room.enterPin}</h1>
        <label className="pin-input-wrap">
          <span className="sr-only">{ja.room.pinLabel}</span>
          <input aria-label={ja.room.pinLabel} value={pin} onChange={(e) => edit(e.target.value)} inputMode="numeric" pattern="[0-9]{4}" autoComplete="off" maxLength={4} disabled={busy} />
          <span className="pin-digits" aria-hidden="true">{[0, 1, 2, 3].map((i) => <span key={i} className={i === pin.length ? "current" : ""}>{pin[i] ?? ""}</span>)}</span>
        </label>
        {error && <p className="room-error" role="alert">{error}</p>}
      </div>
      <div className="pin-keypad">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((digit) => <button key={digit} type="button" disabled={busy || pin.length === 4} onClick={() => edit(pin + digit)}>{digit}</button>)}
        <span />
        <button type="button" disabled={busy || pin.length === 4} onClick={() => edit(pin + "0")}>0</button>
        <button type="button" aria-label={ja.room.deleteDigit} disabled={busy || pin.length === 0} onClick={() => edit(pin.slice(0, -1))}><span aria-hidden="true">⌫</span></button>
      </div>
      <footer className="room-footer">
        <button className="primary" disabled={busy || pin.length !== 4} type="submit">{busy ? ja.room.joining : ja.home.joinRoom}</button>
        <p className="footer-hint" aria-live="polite">{pin.length < 4 ? ja.room.digitsLeft(4 - pin.length) : "\u00a0"}</p>
        <Link className="text-link" href="/">{ja.ended.backToHome}</Link>
      </footer>
    </form>
  </RoomShell>;
}
