import type { ReactNode } from "react";
import { ja } from "@/lib/copy/ja";
import type { Role } from "@/lib/rooms/model";

export function RoomShell({ role, pin, children }: { role: Role; pin?: string; children: ReactNode }) {
  return (
    <main className={`room-screen ${role}`}>
      <header className="room-header">
        <span className="role-chip"><span aria-hidden="true">●</span> {ja.role[role]}</span>
        <div><strong>{ja.common.roomSetup}</strong><span>{pin ? ja.common.room(pin) : ja.common.notConnected}</span></div>
      </header>
      {children}
    </main>
  );
}
