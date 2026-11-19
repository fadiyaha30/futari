import { describe, expect, it } from "vitest";
import { zodTextFormat } from "openai/helpers/zod";
import { ReadingIndex, G1Response, G2Response, G3Response, materialize, validateDraft, draftId, shuffle } from "./generation";
import { source, dictionary, raw1, raw2, raw3, uuid } from "../tests/content-fixture";

describe("JMdict verification", () => {
  it("respects spelling-specific reading restrictions and normalizes kana", () => {
    const index = new ReadingIndex({ version: "test", dictDate: "test", words: [{
      kanji: [{ text: "甲" }, { text: "乙" }],
      kana: [{ text: "コウ", appliesToKanji: ["甲"] }, { text: "おつ", appliesToKanji: ["乙"] }],
      sense: [{ partOfSpeech: ["n"] }],
    }] });
    expect(index.has("甲", "こう")).toBe(true);
    expect(index.has("甲", "おつ")).toBe(false);
    expect(index.has("不明", "ふめい")).toBe(false);
  });
  it("compares alternate readings, not only the supplied gloss reading", () => {
    const data = structuredClone(dictionary);
    data.words[1].kana.push({ text: "でんしゃ", appliesToKanji: ["*"] });
    const index = new ReadingIndex(data);
    const payload = materialize(1, raw1, source);
    expect(() => validateDraft(1, payload, source, index)).toThrow("share a JMdict reading");
  });
  it("recognizes kana headwords alongside kanji without allowing restricted cross-pairings", () => {
    const index = new ReadingIndex({ version: "test", dictDate: "test", words: [{
      kanji: [{ text: "甲" }, { text: "乙" }],
      kana: [{ text: "こう", appliesToKanji: ["甲"] }, { text: "おつ", appliesToKanji: ["乙"] }],
      sense: [{ partOfSpeech: ["n"] }],
    }] });
    expect(index.has("こう", "こう")).toBe(true);
    expect(index.has("おつ", "おつ")).toBe(true);
    expect(index.has("甲", "おつ")).toBe(false);
    expect(index.has("乙", "こう")).toBe(false);
    expect(index.has("こう", "おつ")).toBe(false);
    expect(index.noun({ ...source.vocab[0], word: "こう", reading: "こう" })).toBe(false);
  });
});

describe("source-bound draft validation", () => {
  const index = new ReadingIndex(dictionary);
  it("constructs canonical spans and keeps the correct option after shuffling", () => {
    const payload = materialize(1, raw1, source);
    const result = validateDraft(1, payload, source, index);
    expect(result.vocab_ids).toHaveLength(3);
    expect(result.payload).toMatchObject({ sentence: "これは電車です。" });
    expect(draftId(1, payload)).toBe(draftId(1, payload));
  });
  it("rejects substituted target IDs and unknown choices", () => {
    expect(() => materialize(1, { ...raw1, correctIndex: 1 }, source)).toThrow("Target");
    expect(() => materialize(3, { ...raw3, choices: [{ vocabId: uuid(99), correct: true }, ...raw3.choices.slice(1)] }, source)).toThrow("Unknown");
  });
  it("rejects forged glosses, duplicate options and invalid whole-word spans", () => {
    const payload = materialize(1, raw1, source) as import("../../src/lib/game/content").G1Payload;
    const forged = structuredClone(payload); forged.options[0].gloss.meaning = "invented";
    expect(() => validateDraft(1, forged, source, index)).toThrow("source item");
    const duplicate = materialize(1, { ...raw1, optionIds: [uuid(1), uuid(1), uuid(3)] }, source);
    expect(() => validateDraft(1, duplicate, source, index)).toThrow("Duplicate");
    const spans = structuredClone(payload);
    spans.options.forEach((o) => { o.changed = [0, o.text.length]; });
    expect(() => validateDraft(1, spans, source, index)).toThrow("whole noun");
  });
  it("requires all nine distinct Game 2 pairs and matching source IDs", () => {
    const payload = materialize(2, raw2, source);
    expect(validateDraft(2, payload, source, index).grammar_ids).toHaveLength(3);
    const repeated = { examples: raw2.examples.map(() => raw2.examples[0]) };
    expect(() => materialize(2, repeated, source)).toThrow("nine");
    const wrong = structuredClone(payload) as import("../../src/lib/game/content").G2Payload;
    wrong.vocab[0].id = uuid(99);
    wrong.examples = Object.fromEntries(source.grammar.flatMap((g) => wrong.vocab.map((v) => [`${g.id}:${v.id}`, "例文です。"]))) ;
    expect(() => validateDraft(2, wrong, source, index)).toThrow("ID mismatch");
  });
  it("rejects Game 3 all-true, all-false and duplicate choices", () => {
    expect(validateDraft(3, materialize(3, raw3, source), source, index).vocab_ids).toHaveLength(3);
    const allTrue = materialize(3, { ...raw3, choices: raw3.choices.map((c) => ({ ...c, correct: true })) }, source);
    expect(() => validateDraft(3, allTrue, source, index)).toThrow("incorrect choice");
    expect(() => materialize(3, { ...raw3, choices: raw3.choices.map((c) => ({ ...c, correct: false })) }, source)).toThrow("correct");
    const repeated = materialize(3, { ...raw3, choices: [raw3.choices[0], raw3.choices[1], raw3.choices[1]] }, source);
    expect(() => validateDraft(3, repeated, source, index)).toThrow("Duplicate");
  });
  it("uses structured-output-compatible transport schemas", () => {
    for (const schema of [G1Response, G2Response, G3Response]) {
      const format = zodTextFormat(schema, "draft");
      expect(format.type).toBe("json_schema");
      expect(format.strict).toBe(true);
    }
  });
  it("shuffles without losing entries or mutating the original", () => {
    const input = [1, 2, 3];
    expect(shuffle(input, () => 0)).toEqual([2, 3, 1]);
    expect(input).toEqual([1, 2, 3]);
  });
});
