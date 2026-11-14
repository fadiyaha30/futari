"use client";

import { useState } from "react";
import { ja } from "@/lib/copy/ja";
import type { HostState } from "@/lib/game/host";
import type { GuestView } from "@/lib/game/protocol";
import type { Role } from "@/lib/rooms/model";

type Result = Extract<GuestView, { kind: "g1.result" }>;
type Teacher = Extract<HostState, { stage: "g1.choose" | "g1.result" }>;

function Highlight({ text, span }: { text: string; span: [number, number] }) {
  return <>{text.slice(0, span[0])}<mark>{text.slice(span[0], span[1])}</mark>{text.slice(span[1])}</>;
}

export function GameOneResult({ view, role }: { view: Result; role: Role }) {
  const correct = view.selected === view.correct;
  const order = [view.selected, ...(!correct ? [view.correct] : []), ...view.options.map((_, i) => i).filter((i) => i !== view.selected && i !== view.correct)];
  return <>
    <p className={`answer-status ${correct ? "correct" : "mistake"}`} role="status">
      <span aria-hidden="true">{correct ? "✓" : "×"}</span>
      {role === "sensei" ? ja.g1.seitoChose(view.selected + 1, correct) : correct ? ja.common.correct : ja.common.notCorrect}
    </p>
    <div className="result-options">
      {order.map((i) => {
        const option = view.options[i];
        const selected = i === view.selected;
        const isCorrect = i === view.correct;
        const outcome = isCorrect ? "correct" : selected ? "mistake" : "neutral";
        return <section className={`result-option ${outcome}`} key={i}>
          <p className="answer-label">
            <span className="option-number">{i + 1}</span>
            {selected ? (role === "seito" ? ja.common.yourAnswer : ja.g1.seitosAnswer) : isCorrect ? ja.common.correctAnswer : ja.g1.otherOptions}
            {(selected || isCorrect) && <span>{isCorrect ? `✓ ${ja.common.correct}` : `× ${ja.common.notCorrect}`}</span>}
          </p>
          <p className="option-sentence"><Highlight text={option.text} span={option.changed} /></p>
          {(selected || isCorrect) && <div className="gloss-card"><ruby>{option.gloss.word}<rt>{option.gloss.reading}</rt></ruby><p lang="en">{option.gloss.meaning}</p></div>}
        </section>;
      })}
    </div>
  </>;
}

export function GameOneTeacher({ state, busy, ready, next }: { state: Teacher; busy: boolean; ready: boolean; next: () => void }) {
  return <>
    {state.stage === "g1.choose" ? <>
      <p className="game-instruction">{ja.g1.senseiInstruction}</p>
      <section className="read-aloud-card"><p className="eyebrow">{ja.common.readAloud}</p><p>{state.data.sentence}</p></section>
      <p className="connection-status" role="status">{ja.g1.seitoChoosing}</p>
    </> : <GameOneResult role="sensei" view={{ kind: "g1.result", round: state.round, options: state.data.options, selected: state.choice, correct: state.data.correctIndex }} />}
    <footer className="room-footer">
      <button className="primary" disabled={state.stage !== "g1.result" || busy || !ready} onClick={next}>{busy ? ja.g1.loading : ja.common.nextRound}</button>
      {state.stage === "g1.choose" && <p className="footer-hint">{ja.common.unlocksAfterSubmit}</p>}
    </footer>
  </>;
}

export function GameOneLearner({ view, pending, ready, submit }: { view: Extract<GuestView, { kind: "g1.choose" | "g1.result" }>; pending: boolean; ready: boolean; submit: (choice: number) => void }) {
  const [choice, setChoice] = useState<number | null>(null);
  if (view.kind === "g1.result") return <><GameOneResult view={view} role="seito" /><footer className="room-footer"><p className="locked-answer">{ja.common.answerLocked}</p></footer></>;
  return <form className="game-form" onSubmit={(event) => { event.preventDefault(); if (choice !== null && !pending) submit(choice); }}>
    <p className="game-instruction">{ja.g1.seitoInstruction}</p>
    <fieldset className="answer-options">
      <legend className="sr-only">{ja.g1.seitoInstruction}</legend>
      {view.options.map((text, i) => <label className={`answer-option ${choice === i ? "selected" : ""}`} key={i}>
        <input type="radio" name="answer" value={i} checked={choice === i} disabled={pending} onChange={() => setChoice(i)} />
        <span className="option-number" aria-hidden="true">{i + 1}</span><span>{text}</span>
      </label>)}
    </fieldset>
    <footer className="room-footer">
      <button type="submit" className="primary" disabled={choice === null || pending || !ready}>{pending ? ja.g1.submitting : ja.common.submit}</button>
      <p className="footer-hint" role="status">{pending ? ja.g1.awaitingResult : ja.g1.changeUntilSubmit}</p>
    </footer>
  </form>;
}
