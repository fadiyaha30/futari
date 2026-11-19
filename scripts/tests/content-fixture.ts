import type { Catalog } from "../lib/generation";

/** Synthetic fixture only. Do not import private owner lists in CI. */
export const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const source: Catalog = {
  vocab: [
    { id: uuid(1), word: "電車", reading: "でんしゃ", meaning_en: "train", part_of_speech: null },
    { id: uuid(2), word: "電話", reading: "でんわ", meaning_en: "telephone", part_of_speech: null },
    { id: uuid(3), word: "天気", reading: "てんき", meaning_en: "weather", part_of_speech: null },
  ],
  grammar: [1, 2, 3].map((n) => ({ id: uuid(n + 10), pattern: `文法${n}`, meaning_en: `sense ${n}`, formation: `N + 文法${n}` })),
};
export const dictionary = {
  version: "synthetic", dictDate: "2026-01-01",
  words: source.vocab.map((v) => ({ kanji: [{ text: v.word }], kana: [{ text: v.reading, appliesToKanji: ["*"] }], sense: [{ partOfSpeech: ["n"] }] })),
};
export const raw1 = { prefix: "これは", suffix: "です。", optionIds: source.vocab.map((v) => v.id), correctIndex: 0 };
export const raw2 = { examples: source.grammar.flatMap((g) => source.vocab.map((v) => ({ grammarId: g.id, vocabId: v.id, sentence: `${v.word}を使う例文です。` }))) };
export const raw3 = { prompt: "乗り物を選んでください。", promptEn: "Choose the vehicle.", choices: source.vocab.map((v, i) => ({ vocabId: v.id, correct: i === 0 })) };
