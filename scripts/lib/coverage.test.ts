import { expect, it } from "vitest";
import { coverage } from "./coverage";
import { importEditorial } from "./offline-rounds";
import { ReadingIndex } from "./generation";
import { source, dictionary } from "../tests/content-fixture";

it("does not count distractors as targets or drafts as approved practice", () => {
  const lists = { format_version: 1 as const, vocab: source.vocab.map((v, i) => ({ ...v, jlpt_level: 3 as const, source_refs: [{ entry: i + 1, page: 1 }] })), grammar: source.grammar.map((g, i) => ({ ...g, jlpt_level: 3 as const, source_refs: [{ entry: i + 1, page: 2 }] })) };
  const batch = importEditorial({ format_version: 1, questions: [{ game: 1, prefix: "これは", suffix: "です。", words: source.vocab.map((v) => ({ word: v.word, reading: v.reading })), correctIndex: 0 }] }, lists, "synthetic", new ReadingIndex(dictionary));
  expect(coverage(batch)).toMatchObject({ drafts: 1, approved: 0, vocabulary_targets_or_g2_candidates: 1, vocabulary_seen_including_distractors: 3, grammar_offered: 0, complete_bank_coverage: false, session_practice_verified: false });
  expect(coverage(batch).missing_vocabulary_targets).toHaveLength(2);
  batch.rounds[0].status = "rejected";
  expect(coverage(batch).vocabulary_seen_including_distractors).toBe(0);
});
