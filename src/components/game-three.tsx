"use client";

import { useState } from "react";
import { ja } from "@/lib/copy/ja";
import { toGuestView, type HostState } from "@/lib/game/host";
import type { GuestView } from "@/lib/game/protocol";
import type { Role } from "@/lib/rooms/model";

type Result = Extract<GuestView, { kind: "g3.result" }>;
type Teacher = Extract<HostState, { stage: "g3.choose" | "g3.result" }>;
const icons = { correct: "✓", missed: "◌", mistake: "×", left_out: "−" } as const;

export function GameThreeResult({ view, role }: { view: Result; role: Role }) {
  const found = view.items.filter((item) => item.outcome === "correct").length;
  const missed = view.items.filter((item) => item.outcome === "missed").length;
  const extra = view.items.filter((item) => item.outcome === "mistake").length;
  const total = found + missed;
  return <>
    <section className="revealed-question"><h2 className="eyebrow">{role === "sensei" ? ja.g3.youRead : ja.g3.senseiSaid}</h2><p>{view.prompt}</p>{role === "seito" && <p lang="en">{view.promptEn}</p>}</section>
    <p className="g3-summary" role="status">{missed === 0 && extra === 0 ? ja.g3.summaryAllCorrect(total) : ja.g3.summaryNotQuite(found, total, extra)}</p>
    <div className="g3-result-list">{view.items.map((item, i) => <section key={i} className={`g3-result-row ${item.outcome}`}>
      <span className="result-kanji">{item.text}</span><div><h2>{ja.g3.outcome[item.outcome]}</h2><p>{item.reading}</p><p lang="en">{item.meaning}</p>{role === "seito" && item.outcome === "missed" && <p>{ja.g3.youDidNotSelect}</p>}</div><span className="outcome-icon" aria-hidden="true">{icons[item.outcome]}</span>
    </section>)}</div>
  </>;
}

export function GameThreeTeacher({ state, busy, ready, next }: { state: Teacher; busy: boolean; ready: boolean; next: () => void }) {
  const view = toGuestView(state);
  return <>
    {state.stage === "g3.choose" ? <>
      <p className="game-instruction">{ja.g3.senseiInstruction}</p>
      <section className="read-aloud-card game-three-card"><h2 className="eyebrow">{ja.common.readAloud}</h2><p>{state.data.prompt}</p></section>
      <section className="answer-key"><h2 className="eyebrow">{ja.g3.answerKey}</h2><div>{state.data.choices.map((choice, i) => <p key={i} className={choice.correct ? "key-correct" : ""}>{choice.text}{choice.correct && <span><span aria-hidden="true"> ✓</span><span className="sr-only">{ja.common.correct}</span></span>}</p>)}</div></section>
      <p className="connection-status" role="status">{ja.g3.seitoSelecting}</p>
    </> : view.kind === "g3.result" && <GameThreeResult view={view} role="sensei" />}
    <footer className="room-footer"><button className="primary" disabled={state.stage !== "g3.result" || busy || !ready} onClick={next}>{ja.common.nextRound}</button>{state.stage === "g3.choose" && <p className="footer-hint">{ja.common.unlocksAfterSubmit}</p>}</footer>
  </>;
}

export function GameThreeLearner({ view, pending, ready, submit }: { view: Extract<GuestView, { kind: "g3.choose" | "g3.result" }>; pending: boolean; ready: boolean; submit: (choices: number[]) => void }) {
  const [choices, setChoices] = useState<number[]>([]);
  if (view.kind === "g3.result") return <><GameThreeResult view={view} role="seito" /><footer className="room-footer"><p className="locked-answer">{ja.common.answerLocked}</p></footer></>;
  const toggle = (index: number) => setChoices((previous) => previous.includes(index) ? previous.filter((i) => i !== index) : [...previous, index]);
  return <form className="game-form" onSubmit={(event) => { event.preventDefault(); if (choices.length && !pending) submit(choices); }}>
    <p className="game-instruction">{ja.g3.seitoInstruction}</p>
    <fieldset className="choice-grid"><legend className="sr-only">{ja.g3.seitoInstruction}</legend>{view.choices.map((choice, i) => <label className={`choice-tile ${choices.includes(i) ? "selected" : ""}`} key={i}><span>{choice}</span><input type="checkbox" checked={choices.includes(i)} disabled={pending} onChange={() => toggle(i)} /></label>)}</fieldset>
    <p className="repeat-hint">{ja.g3.askToRepeat}</p>
    <footer className="room-footer"><button className="primary" type="submit" disabled={!choices.length || pending || !ready}>{pending ? ja.g1.submitting : ja.common.submit}</button><p className="footer-hint" role="status">{pending ? ja.g1.awaitingResult : ja.g3.selectedCount(choices.length)}</p></footer>
  </form>;
}
