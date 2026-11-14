import { describe, expect, it } from "vitest";
import { G1Payload, G2Payload, G3Payload } from "./content";
import { applyGuestAction, buildRecap, gradeG3, logG2Round, toGuestView, type HostState } from "./host";
import { GuestAction, ViewMessage } from "./protocol";

const g1 = G1Payload.parse({
  sentence: "電車が止まったので、会社に遅れました。",
  options: [
    { text: "電車が止まったので、会社に遅れました。", changed: [13, 15], gloss: { word: "遅れる", reading: "おくれる", meaning: "to be late" } },
    { text: "電車が止まったので、会社に送れました。", changed: [13, 15], gloss: { word: "送る", reading: "おくる", meaning: "to send" } },
    { text: "電車が止まったので、会社に離れました。", changed: [13, 15], gloss: { word: "離れる", reading: "はなれる", meaning: "to leave" } },
  ],
  correctIndex: 0,
});

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const grammar = [1, 2, 3].map((n) => ({ id: id(n), pattern: `文法${n}`, meaning: `grammar ${n}` }));
const vocab = [4, 5, 6].map((n) => ({ id: id(n), word: `単語${n}`, reading: `たんご${n}`, meaning: `word ${n}` }));
const g2 = G2Payload.parse({
  grammar,
  vocab,
  examples: Object.fromEntries(grammar.flatMap((g) => vocab.map((v) => [`${g.id}:${v.id}`, "先生だけの例文"]))),
});

const g3 = G3Payload.parse({
  prompt: "動物を全部選んでください。",
  promptEn: "Choose all the animals.",
  choices: [
    { text: "犬", reading: "いぬ", meaning: "dog", correct: true },
    { text: "猫", reading: "ねこ", meaning: "cat", correct: true },
    { text: "卵", reading: "たまご", meaning: "egg", correct: false },
    { text: "水", reading: "みず", meaning: "water", correct: false },
  ],
});

const base = { round: 1, roundId: id(10), log: [], played: [id(10)] };
const g1State: HostState = { ...base, stage: "g1.choose", data: g1 };
const g3State: HostState = { ...base, stage: "g3.choose", data: g3 };

describe("guest information boundary", () => {
  it("sends only option text before a Game 1 answer", () => {
    const view = toGuestView(g1State);
    expect(view).toEqual({ kind: "g1.choose", round: 1, options: g1.options.map((o) => o.text) });
    expect(JSON.stringify(view)).not.toMatch(/correctIndex|gloss|changed|reading|meaning/);
  });

  it("hides all Game 2 candidates while the teacher chooses", () => {
    expect(toGuestView({ ...base, stage: "g2.choosing", data: g2 })).toEqual({ kind: "g2.waiting", round: 1 });
  });

  it("sends the chosen pair without examples, meanings, or other candidates", () => {
    const view = toGuestView({ ...base, stage: "g2.speak", data: g2, grammarId: id(1), vocabId: id(4), attempt: 2 });
    expect(view).toEqual({ kind: "g2.speak", round: 1, attempt: 2, grammar: { pattern: "文法1" }, word: { text: "単語4", reading: "たんご4" } });
    expect(JSON.stringify(view)).not.toMatch(/先生だけの例文|meaning|文法2|単語5/);
  });

  it("hides Game 3 question, translations, readings and answer key before submit", () => {
    const view = toGuestView(g3State);
    expect(view).toEqual({ kind: "g3.choose", round: 1, choices: ["犬", "猫", "卵", "水"] });
    expect(JSON.stringify(view)).not.toMatch(/prompt|correct|reading|meaning|Choose all/);
  });

  it("reveals Game 1 answers only after a valid submission", () => {
    const result = applyGuestAction(g1State, { type: "g1.submit", viewSeq: 1, round: 1, choice: 1 });
    expect(result?.stage).toBe("g1.result");
    expect(toGuestView(result!)).toMatchObject({ kind: "g1.result", correct: 0, selected: 1 });
    expect(result?.log[0].review).toEqual([{ ...g1.options[0].gloss, reason: "chose", chosen: "送る" }]);
  });
});

describe("grading and action validation", () => {
  it("distinguishes a hit, omission, extra choice, and correctly excluded choice", () => {
    expect(gradeG3(g3, [0, 2])).toEqual(["correct", "missed", "mistake", "left_out"]);
  });

  it("ignores stale, out-of-stage, and out-of-range Game 1 actions", () => {
    expect(applyGuestAction(g1State, { type: "g1.submit", viewSeq: 1, round: 2, choice: 0 })).toBeNull();
    expect(applyGuestAction(g1State, { type: "g3.submit", viewSeq: 1, round: 1, choices: [0] })).toBeNull();
    expect(applyGuestAction(g1State, { type: "g1.submit", viewSeq: 1, round: 1, choice: 3 })).toBeNull();
    expect(applyGuestAction(g1State, { type: "hello" })).toBeNull();
  });

  it("ignores a duplicate submit after the result is shown", () => {
    const action = { type: "g1.submit", viewSeq: 1, round: 1, choice: 0 } as const;
    const result = applyGuestAction(g1State, action)!;
    expect(applyGuestAction(result, action)).toBeNull();
    expect(result.log).toHaveLength(1);
  });

  it("normalizes Game 3 selections and logs omissions and extras", () => {
    const result = applyGuestAction(g3State, { type: "g3.submit", viewSeq: 1, round: 1, choices: [0, 0, 2, 99] });
    expect(result).toMatchObject({ stage: "g3.result", choices: [0, 2] });
    expect(result?.log[0].review.map((r) => [r.word, r.reason])).toEqual([["猫", "missed"], ["卵", "mistake"]]);
  });

  it("rejects malformed messages before they reach the engine", () => {
    expect(GuestAction.safeParse({ type: "g1.submit", viewSeq: 1, round: 1, choice: -1 }).success).toBe(false);
    expect(GuestAction.safeParse({ type: "g3.submit", viewSeq: 1, round: 1, choices: [0.5] }).success).toBe(false);
    expect(ViewMessage.safeParse({ seq: -1, view: { kind: "lobby" } }).success).toBe(false);
    expect(ViewMessage.safeParse({ seq: 1, view: { kind: "unknown" } }).success).toBe(false);
  });
});

describe("content and recap", () => {
  it("rejects Game 1 options that differ outside the changed span", () => {
    const invalid = structuredClone(g1);
    invalid.options[1].text = `明日${invalid.options[1].text}`;
    expect(G1Payload.safeParse(invalid).success).toBe(false);
  });

  it("rejects a Game 1 correct option that is not the spoken sentence", () => {
    expect(G1Payload.safeParse({ ...g1, correctIndex: 1 }).success).toBe(false);
  });

  it("requires at least one correct Game 3 choice", () => {
    expect(G3Payload.safeParse({ ...g3, choices: g3.choices.map((c) => ({ ...c, correct: false })) }).success).toBe(false);
  });

  it("counts completed rounds and collects review items without scores", () => {
    const first = applyGuestAction(g1State, { type: "g1.submit", viewSeq: 1, round: 1, choice: 1 })!;
    const second = applyGuestAction({ ...g3State, log: first.log }, { type: "g3.submit", viewSeq: 1, round: 1, choices: [0] })!;
    const log = logG2Round(second);
    expect(buildRecap(log)).toEqual({
      games: [{ game: 1, rounds: 1 }, { game: 3, rounds: 1 }, { game: 2, rounds: 1 }],
      review: [
        { ...g1.options[0].gloss, reason: "chose", chosen: "送る" },
        { word: "猫", reading: "ねこ", meaning: "cat", reason: "missed" },
      ],
    });
    expect(buildRecap([])).toEqual({ games: [], review: [] });
  });
});
