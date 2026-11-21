import type { ReactNode } from "react";
import { ja } from "@/lib/copy/ja";
import type { Role } from "@/lib/rooms/model";
import type { GameNo } from "@/lib/game/host";

export function RoomShell({ role, teacherName, pin, round, game, attempt, onMenu, children }: { role: Role; teacherName?: string | null; pin?: string; round?: number; game?: GameNo; attempt?: number; onMenu?: () => void; children: ReactNode }) {
  return (
    <main className={`room-screen ${role}`}>
      <header className="room-header">
        <div className="header-role">{role === "sensei" && onMenu && <button className="menu-button" aria-label={ja.common.sessionMenu} onClick={onMenu}>☰</button>}<span className="role-chip"><span aria-hidden="true">●</span> {ja.role[role]}</span></div>
        <div><strong>{game ? <><span className={`header-game-badge game-${game}`} aria-hidden="true">{`0${game}`}</span>{ja.games[game].name}</> : ja.common.roomSetup}</strong><span>{round ? attempt && attempt > 1 ? ja.common.roundAttempt(round, attempt) : ja.common.round(round) : pin ? ja.common.room(pin) : ja.common.notConnected}</span></div>
      </header>
      {teacherName && <p className="room-teacher-name">{ja.room.teacherDisplayName(teacherName)}</p>}
      {children}
    </main>
  );
}
