"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { TeacherNameForm } from "./teacher-name-form";
import { RoomShell } from "./room-shell";
import { GameOneLearner, GameOneTeacher } from "./game-one";
import { GameTwoLearner, GameTwoTeacher } from "./game-two";
import { GameThreeLearner, GameThreeTeacher } from "./game-three";
import { useRoom } from "@/lib/realtime/use-room";
import { ja } from "@/lib/copy/ja";
import type { Role } from "@/lib/rooms/model";
import type { GameNo } from "@/lib/game/host";

export function RoomLobby({ roomId, role }: { roomId: string; role: Role }) {
  const session = useRoom(roomId, role);
  const [selected, setSelected] = useState<GameNo | null>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const ended = session.room?.status === "closed" || session.view?.kind === "ended";
  const view = session.view;
  const teacher = session.hostState;
  const loading = !session.room || (role === "sensei" && !teacher && !ended);
  const enteringName = role === "sensei" && !session.room?.teacher_name && !ended && (!teacher || teacher.stage === "lobby");
  const teacherName = session.room?.teacher_name ? ja.room.teacherDisplayName(session.room.teacher_name) : null;
  const round = view && "round" in view ? view.round : undefined;
  const gameNumber = round ? view?.kind.startsWith("g1.") ? 1 : view?.kind.startsWith("g2.") ? 2 : 3 : undefined;
  const attempt = view?.kind === "g2.speak" ? view.attempt : undefined;
  let game: ReactNode = null;
  if (role === "sensei") {
    if (teacher?.stage === "g1.choose" || teacher?.stage === "g1.result") game = <GameOneTeacher state={teacher} busy={session.working} ready={session.ready} next={session.next} />;
    else if (teacher?.stage === "g2.choosing" || teacher?.stage === "g2.speak") game = <GameTwoTeacher state={teacher} busy={session.working} ready={session.ready} pickGrammar={session.pickGrammar} pickVocab={session.pickVocab} send={session.sendPair} retry={session.tryAgain} next={session.next} />;
    else if (teacher?.stage === "g3.choose" || teacher?.stage === "g3.result") game = <GameThreeTeacher state={teacher} busy={session.working} ready={session.ready} next={session.next} />;
  } else {
    if (view?.kind === "g1.choose" || view?.kind === "g1.result") game = <GameOneLearner key={`${view.kind}:${view.round}`} view={view} ready={session.canSubmit} pending={session.pending} submit={session.submit} />;
    else if (view?.kind === "g2.waiting" || view?.kind === "g2.speak") game = <GameTwoLearner view={view} />;
    else if (view?.kind === "g3.choose" || view?.kind === "g3.result") game = <GameThreeLearner key={`${view.kind}:${view.round}`} view={view} ready={session.canSubmit} pending={session.pending} submit={session.submit} />;
  }

  return <RoomShell role={role} teacherName={session.room?.teacher_name} pin={enteringName ? undefined : session.room?.pin} round={round} game={gameNumber} attempt={attempt} onMenu={session.room && !ended ? () => menu.current?.showModal() : undefined}>
    <div className="room-content">
      {session.error && <div className="room-error" role="alert">
        <p>{session.error === "unavailable" ? ja.room.unavailable : ja.connection.failed}</p>
        {session.error === "connection" && <button className="secondary" onClick={session.retry}>{ja.connection.retry}</button>}
        {session.error === "unavailable" && <Link className="text-link" href="/join">{ja.home.joinRoom}</Link>}
      </div>}
      {game && session.room && !ended && !session.peer && <p className="connection-status" role="status">{role === "sensei" ? ja.session.seitoDisconnected : ja.session.senseiDisconnected}</p>}
      {loading && !session.error && <p className="room-loading" role="status">{ja.room.loading}</p>}
      {ended ? <>
        <section className="waiting-panel"><h1>{ja.ended.title}</h1><p>{teacherName ? ja.room.namedClosed(teacherName) : ja.ended.closedBySensei}</p></section>
        <footer className="room-footer"><Link className="button-link secondary" href="/">{ja.ended.backToHome}</Link></footer>
      </> : loading ? null : enteringName ? <TeacherNameForm save={session.setTeacherName} ready={session.ready} close={session.close} /> : session.noMore && role === "sensei" ? <>
        <section className="waiting-panel"><h1>{ja.session.noMoreRounds}</h1></section>
        <footer className="room-footer stacked-actions"><button className="primary" disabled={session.working} onClick={session.lobby}>{ja.session.changeGame}</button><button className="secondary" disabled={session.working} onClick={session.close}>{ja.session.endSession}</button></footer>
      </> : game ?? (session.room && <>
        {role === "sensei" ? <>
          {!session.peer && <section className="waiting-panel">
            <p className="eyebrow">{ja.room.pinLabel}</p><h1>{ja.room.tellSeito}</h1>
            <div className="pin-digits host-pin" aria-label={`${ja.room.pinLabel} ${session.room.pin}`}>{session.room.pin.split("").map((digit, i) => <span key={i} aria-hidden="true">{digit}</span>)}</div>
            <p className="pin-hint">{ja.room.pinHint}</p>
          </section>}
          <p className={`connection-status ${session.peer ? "connected" : ""}`} role="status"><span aria-hidden="true">●</span>{session.peer ? ja.room.seitoJoined : ja.room.waitingForSeito}</p>
          {session.peer && <section className="game-picker">
            <h1>{ja.room.chooseGame}</h1>
            <div role="radiogroup" aria-label={ja.room.chooseGame}>
              {([1, 2, 3] as const).map((number) => <label key={number} className={`game-card ${number === selected ? "selected" : ""}`}><input type="radio" name="game" value={number} checked={number === selected} disabled={session.working} onChange={() => setSelected(number)} /><span className={`game-badge game-${number}`}>{`0${number}`}</span><span><strong>{ja.games[number].name}</strong><span>{ja.games[number].description}</span></span></label>)}
            </div>
          </section>}
          <footer className="room-footer stacked-actions">
            {session.peer && <button className="primary" disabled={!selected || !session.ready || session.working} onClick={() => { if (selected) void session.start(selected); }}>{session.workingAction === "next" ? ja.g1.loading : ja.room.startGame}</button>}
            <button className="secondary" disabled={!session.ready || session.working} onClick={session.close}>{session.workingAction === "end" ? ja.room.closing : ja.room.closeRoom}</button>
          </footer>
        </> : <>
          <p className={`connection-status ${session.peer ? "connected" : ""}`} role="status"><span aria-hidden="true">●</span>{session.peer ? (teacherName ? ja.room.namedConnected(teacherName) : ja.room.connectedToSensei) : ja.room.waiting}</p>
          <section className="waiting-panel guest-waiting"><h1>{teacherName ? ja.room.namedChoosing(teacherName) : ja.room.senseiChoosingGame}</h1><p>{ja.room.senseiChoosingGameHint}</p></section>
        </>}
      </>)}
    </div>
    {role === "sensei" && <dialog ref={menu} className="session-menu" aria-labelledby="session-menu-title">
      <h2 id="session-menu-title">{ja.session.title}</h2>
      <button disabled={session.working || !round} onClick={() => { menu.current?.close(); void session.lobby(); }}><strong>{ja.session.changeGame}</strong><span>{ja.session.changeGameDescription}</span></button>
      <button className="end-session" disabled={session.working} onClick={() => { menu.current?.close(); void session.close(); }}><strong>{ja.session.endSession}</strong><span>{ja.session.endSessionDescription}</span></button>
      <button className="secondary" onClick={() => menu.current?.close()}>{ja.session.backToRound}</button>
    </dialog>}
  </RoomShell>;
}
