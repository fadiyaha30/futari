import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GameTwoLearner, GameTwoTeacher } from "./game-two";
import type { HostState } from "../lib/game/host";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const grammar = [1, 2, 3].map(n => ({ id: id(n), pattern: `文法${n}`, meaning: "grammar" }));
const vocab = [4, 5, 6].map(n => ({ id: id(n), word: `単語${n}`, reading: `たんご${n}`, meaning: "word" }));
const data = { grammar, vocab, examples: Object.fromEntries(grammar.flatMap(g => vocab.map(v => [`${g.id}:${v.id}`, "先生だけの例文"]))) };
const choosing: Extract<HostState, { stage: "g2.choosing" }> = { stage: "g2.choosing", round: 1, roundId: id(7), log: [], played: [], data };
const actions = { busy: false, ready: true, pickGrammar: () => {}, pickVocab: () => {}, send: () => {}, retry: () => {}, next: () => {} };
const ruby = '<ruby class="g2-vocabulary">単語4<rp>（</rp><rt>たんご4</rt><rp>）</rp></ruby>';

describe("Game 2 vocabulary furigana", () => {
  it("renders readings above every teacher vocabulary candidate", () => {
    const html = renderToStaticMarkup(createElement(GameTwoTeacher, { ...actions, state: choosing }));
    expect(html).toContain(ruby);
    expect(html.match(/<ruby /g)).toHaveLength(3);
    expect(html).not.toContain("candidate-reading");
  });
  it("renders furigana in the teacher's sent pair", () => {
    const state: Extract<HostState, { stage: "g2.speak" }> = { ...choosing, stage: "g2.speak", grammarId: id(1), vocabId: id(4), attempt: 1 };
    const html = renderToStaticMarkup(createElement(GameTwoTeacher, { ...actions, state }));
    expect(html).toContain(ruby);
    expect(html).toContain("先生だけの例文");
    expect(html).not.toContain("prompt-reading");
  });
  it("renders the learner pair with furigana on initial and retry attempts", () => {
    for (const attempt of [1, 2]) {
      const html = renderToStaticMarkup(createElement(GameTwoLearner, { view: { kind: "g2.speak", round: 1, attempt, grammar: { pattern: "文法1" }, word: { text: "単語4", reading: "たんご4" } } }));
      expect(html).toContain(ruby);
      expect(html).not.toContain("先生だけの例文");
    }
  });
});
