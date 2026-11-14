import type { ReactNode } from "react";
import { ja } from "@/lib/copy/ja";
import type { Role } from "@/lib/rooms/model";

export function RoomShell({ role, pin, round, onMenu, children }: { role: Role; pin?: string; round?: number; onMenu?: () => void; children: ReactNode }) {
  return (
    <main className={`room-screen ${role}`}>
      <header className="room-header">
        <div className="header-role">{role === "sensei" && onMenu && <button className="menu-button" aria-label={ja.common.sessionMenu} onClick={onMenu}>☰</button>}<span className="role-chip"><span aria-hidden="true">●</span> {ja.role[role]}</span></div>
        <div><strong>{round ? ja.games[1].name : ja.common.roomSetup}</strong><span>{round ? ja.common.round(round) : pin ? ja.common.room(pin) : ja.common.notConnected}</span></div>
      </header>
      {children}
    </main>
  );
}
