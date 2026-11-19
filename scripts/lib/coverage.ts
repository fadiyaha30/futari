import { RoundRow } from "../../src/lib/game/content";
import type { LocalBatch } from "./offline-rounds";

/** Bank presence is not proof that an item was selected/practised in a session. */
export function coverage(batch: LocalBatch) {
  const targetWords = new Set<string>(), seenWords = new Set<string>(), offeredGrammar = new Set<string>();
  const key = (word: string, reading: string) => JSON.stringify([word, reading]);
  let validDrafts = 0, approved = 0;
  for (const row of batch.rounds) {
    if (row.status === "rejected") continue;
    const result = RoundRow.safeParse(row);
    if (!result.success) continue;
    const r = result.data;
    if (row.status === "approved") approved++; else validDrafts++;
    if (r.game === 1) {
      r.payload.options.forEach((o) => seenWords.add(key(o.gloss.word, o.gloss.reading)));
      const correct = r.payload.options[r.payload.correctIndex].gloss;
      targetWords.add(key(correct.word, correct.reading));
    } else if (r.game === 2) {
      r.payload.vocab.forEach((v) => { seenWords.add(key(v.word, v.reading)); targetWords.add(key(v.word, v.reading)); });
      r.payload.grammar.forEach((g) => offeredGrammar.add(g.pattern));
    } else {
      r.payload.choices.forEach((c) => { seenWords.add(key(c.text, c.reading)); if (c.correct) targetWords.add(key(c.text, c.reading)); });
    }
  }
  const missingVocab = batch.catalog.vocab.filter((v) => !targetWords.has(key(v.word, v.reading))).map(({ word, reading }) => ({ word, reading }));
  const missingGrammar = batch.catalog.grammar.filter((g) => !offeredGrammar.has(g.pattern)).map((g) => g.pattern);
  return {
    drafts: validDrafts, approved, rounds_per_game: [1, 2, 3].map((game) => ({ game, count: batch.rounds.filter((r) => r.game === game && r.status !== "rejected").length })),
    vocabulary_source_forms: batch.catalog.vocab.length, vocabulary_targets_or_g2_candidates: targetWords.size, vocabulary_seen_including_distractors: seenWords.size,
    grammar_source_points: batch.catalog.grammar.length, grammar_offered: offeredGrammar.size,
    missing_vocabulary_targets: missingVocab, missing_grammar: missingGrammar,
    complete_bank_coverage: missingVocab.length === 0 && missingGrammar.length === 0,
    session_practice_verified: false,
  };
}
