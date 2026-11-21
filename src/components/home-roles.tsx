"use client";

import { createContext, useContext, useId, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ja } from "@/lib/copy/ja";
import { createRoom } from "@/lib/rooms/client";
import styles from "@/app/home.module.css";

type Actions = { busy: boolean; errorFor: string | null; create: (id: string) => Promise<void>; join: () => void };
const HomeActions = createContext<Actions | null>(null);

export function HomeActionsProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const locked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [errorFor, setErrorFor] = useState<string | null>(null);

  async function create(id: string) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setErrorFor(null);
    try {
      router.push(`/host/${await createRoom()}`);
    } catch {
      locked.current = false;
      setBusy(false);
      setErrorFor(id);
    }
  }

  return <HomeActions.Provider value={{ busy, errorFor, create, join: () => router.push("/join") }}>{children}</HomeActions.Provider>;
}

export function HomeRoomButton({ role, className = "", arrow = false }: { role: "sensei" | "seito"; className?: string; arrow?: boolean }) {
  const actions = useContext(HomeActions);
  const id = useId();
  if (!actions) throw new Error("Home actions provider is required");
  const teacher = role === "sensei";
  const error = actions.errorFor === id;
  return <>
    <button type="button" className={className} disabled={actions.busy} aria-busy={teacher && actions.busy} aria-describedby={error ? `${id}-error` : undefined} onClick={teacher ? () => void actions.create(id) : actions.join}>
      <span>{teacher ? actions.busy ? ja.room.creating : ja.home.createRoom : ja.home.joinRoom}</span>
      {arrow && <span aria-hidden="true">→</span>}
    </button>
    {error && <p id={`${id}-error`} className={styles.error} role="alert">{ja.connection.failed}</p>}
  </>;
}

export function HomeRoles() {
  return <section className={styles.split} aria-label={ja.home.question}>
    <div className={styles.teacher}>
      <div className={styles.roleInner}>
        <div className={styles.roleContent}>
          <div>
            <h2 className="sr-only">{ja.role.sensei}</h2>
            <p className={styles.roleLabel}><span>{ja.home.teacherLabel}</span><span className={styles.roleTask}> — {ja.home.teacherTask}</span></p>
            <p className={styles.roleDescription}>{ja.home.teacherLines.map(line => <span key={line}>{line}</span>)}</p>
          </div>
          <div className={styles.roleActions}>
            <HomeRoomButton role="sensei" className={styles.roleButton} arrow />
            <p className={styles.roleNote}>{ja.home.teacherNote}</p>
          </div>
        </div>
        <p className={styles.verticalRole} aria-hidden="true">{ja.role.sensei}</p>
      </div>
    </div>
    <div className={styles.student}>
      <div className={styles.roleInner}>
        <p className={styles.verticalRole} aria-hidden="true">{ja.role.seito}</p>
        <div className={styles.roleContent}>
          <div>
            <h2 className="sr-only">{ja.role.seito}</h2>
            <p className={styles.roleLabel}><span>{ja.home.studentLabel}</span><span className={styles.roleTask}> — {ja.home.studentTask}</span></p>
            <p className={styles.roleDescription}>{ja.home.studentLines.map(line => <span key={line}>{line}</span>)}</p>
          </div>
          <div className={styles.roleActions}><HomeRoomButton role="seito" className={styles.roleButton} arrow /></div>
        </div>
      </div>
    </div>
    <span className={styles.together} aria-hidden="true">{ja.home.together}</span>
  </section>;
}
