"use client";

import { ja } from "@/lib/copy/ja";
import type { HostState } from "@/lib/game/host";
import type { GuestView } from "@/lib/game/protocol";

type Teacher = Extract<HostState, { stage: "g2.choosing" | "g2.speak" }>;

function Vocabulary({ text, reading }: { text: string; reading: string }) {
  return <ruby className="g2-vocabulary">{text}<rp>（</rp><rt>{reading}</rt><rp>）</rp></ruby>;
}

function Pair({ grammar, word, compact = false }: { grammar: string; word: { text: string; reading: string }; compact?: boolean }) {
  return <div className={`pair-cards ${compact ? "compact" : ""}`}>
    <section className="prompt-card"><h2 className="eyebrow">{ja.g2.grammar}</h2><p className="prompt-text">{grammar}</p></section>
    <section className="prompt-card"><h2 className="eyebrow">{ja.g2.word}</h2><p className="prompt-text"><Vocabulary text={word.text} reading={word.reading} /></p></section>
  </div>;
}

export function GameTwoTeacher({ state, busy, ready, pickGrammar, pickVocab, send, retry, next }: {
  state: Teacher; busy: boolean; ready: boolean; pickGrammar: (id: string) => void; pickVocab: (id: string) => void; send: () => void; retry: () => void; next: () => void;
}) {
  if (state.stage === "g2.choosing") {
    const complete = Boolean(state.grammarId && state.vocabId);
    const hint = complete ? ja.g2.bothSelected : state.grammarId ? ja.g2.pickWordToContinue : state.vocabId ? ja.g2.pickGrammarToContinue : ja.g2.pickOne;
    return <>
      <p className="game-instruction">{ja.g2.senseiInstruction}</p>
      <div className="candidate-columns">
      <section className="candidate-group" aria-labelledby="grammar-heading"><h2 id="grammar-heading">{ja.g2.grammar}</h2>
        {state.data.grammar.map((grammar) => <button type="button" key={grammar.id} aria-pressed={state.grammarId === grammar.id} disabled={busy || !ready} className={`candidate-card ${state.grammarId === grammar.id ? "selected" : ""}`} onClick={() => pickGrammar(grammar.id)}><span className="choice-dot" aria-hidden="true">{state.grammarId === grammar.id ? "●" : "○"}</span><span>{grammar.pattern}</span></button>)}
      </section>
      <section className="candidate-group" aria-labelledby="vocab-heading"><h2 id="vocab-heading">{ja.g2.vocabulary}</h2>
        {state.data.vocab.map((word) => <button type="button" key={word.id} aria-pressed={state.vocabId === word.id} disabled={busy || !ready} className={`candidate-card ${state.vocabId === word.id ? "selected" : ""}`} onClick={() => pickVocab(word.id)}><span className="choice-dot" aria-hidden="true">{state.vocabId === word.id ? "●" : "○"}</span><span><Vocabulary text={word.word} reading={word.reading} /></span></button>)}
      </section>
      </div>
      <footer className="room-footer"><button className="primary" disabled={!complete || busy || !ready} onClick={send}>{ja.g2.sendToSeito}</button><p className="footer-hint" role="status">{hint}</p></footer>
    </>;
  }
  const grammar = state.data.grammar.find((item) => item.id === state.grammarId)!;
  const word = state.data.vocab.find((item) => item.id === state.vocabId)!;
  return <>
    <p className="connection-status" role="status">{state.attempt > 1 ? ja.g2.tryingAgain : ja.g2.sent}</p>
    <h2 className="section-label">{ja.g2.seitosPrompt}</h2>
    <Pair compact grammar={grammar.pattern} word={{ text: word.word, reading: word.reading }} />
    <p className="game-instruction">{state.attempt > 1 ? ja.g2.listenAgainAndFeedback : ja.g2.listenAndFeedback}</p>
    <section className="teacher-example"><h2 className="eyebrow">{ja.g2.exampleOnlyForYou}</h2><p>{state.data.examples[`${state.grammarId}:${state.vocabId}`]}</p></section>
    <footer className="room-footer split-actions"><button className="secondary" disabled={busy || !ready} onClick={retry}>{ja.common.tryAgain}</button><button className="primary" disabled={busy || !ready} onClick={next}>{ja.common.nextRound}</button></footer>
  </>;
}

export function GameTwoLearner({ view }: { view: Extract<GuestView, { kind: "g2.waiting" | "g2.speak" }> }) {
  if (view.kind === "g2.waiting") return <section className="waiting-panel guest-waiting"><h1>{ja.g2.senseiChoosingPrompt}</h1><p>{ja.g2.senseiChoosingPromptHint}</p></section>;
  return <>
    {view.attempt > 1 && <aside className="retry-cue"><h2>{ja.g2.retryTitle}</h2><p>{ja.g2.retryBody}</p></aside>}
    <p className="game-instruction">{ja.g2.seitoInstruction}</p>
    <Pair grammar={view.grammar.pattern} word={view.word} />
    <footer className="room-footer"><p className="footer-hint speaking-hint">{ja.g2.seitoHint}</p></footer>
  </>;
}
