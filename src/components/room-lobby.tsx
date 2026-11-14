"use client";

import Link from "next/link";
import { RoomShell } from "./room-shell";
import { useRoom } from "@/lib/realtime/use-room";
import { ja } from "@/lib/copy/ja";
import type { Role } from "@/lib/rooms/model";

export function RoomLobby({ roomId, role }: { roomId: string; role: Role }) {
  const session = useRoom(roomId, role);
  const ended = session.room?.status === "closed" || session.view?.kind === "ended";
  return <RoomShell role={role} pin={session.room?.pin}>
    <div className="room-content">
      {session.error && <div className="room-error" role="alert">
        <p>{session.error === "unavailable" ? ja.room.unavailable : ja.connection.failed}</p>
        {session.error === "connection" && <button className="secondary" onClick={session.retry}>{ja.connection.retry}</button>}
        {session.error === "unavailable" && <Link className="text-link" href="/join">{ja.home.joinRoom}</Link>}
      </div>}
      {!session.room && !session.error && <p className="room-loading" role="status">{ja.room.loading}</p>}
      {ended ? <>
        <section className="waiting-panel"><h1>{ja.ended.title}</h1><p>{ja.ended.closedBySensei}</p></section>
        <footer className="room-footer"><Link className="button-link secondary" href="/">{ja.ended.backToHome}</Link></footer>
      </> : session.room && <>
        {role === "sensei" ? <>
          {!session.peer && <section className="waiting-panel">
            <p className="eyebrow">{ja.room.pinLabel}</p>
            <h1>{ja.room.tellSeito}</h1>
            <div className="pin-digits host-pin" aria-label={`${ja.room.pinLabel} ${session.room.pin}`}>{session.room.pin.split("").map((digit, i) => <span key={i} aria-hidden="true">{digit}</span>)}</div>
            <p className="pin-hint">{ja.room.pinHint}</p>
          </section>}
          <p className={`connection-status ${session.peer ? "connected" : ""}`} role="status"><span aria-hidden="true">●</span>{session.peer ? ja.room.seitoJoined : ja.room.waitingForSeito}</p>
          {session.peer && <section className="waiting-panel connected-panel"><h1>{ja.room.chooseGame}</h1></section>}
          <footer className="room-footer"><button className="secondary" disabled={!session.ready || session.closing} onClick={session.close}>{session.closing ? ja.room.closing : ja.room.closeRoom}</button></footer>
        </> : <>
          <p className={`connection-status ${session.peer ? "connected" : ""}`} role="status"><span aria-hidden="true">●</span>{session.peer ? ja.room.connectedToSensei : ja.room.waiting}</p>
          <section className="waiting-panel guest-waiting"><h1>{ja.room.senseiChoosingGame}</h1><p>{ja.room.senseiChoosingGameHint}</p></section>
        </>}
      </>}
    </div>
  </RoomShell>;
}
