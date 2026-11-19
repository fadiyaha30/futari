import { describe, expect, it } from "vitest";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { resolve } from "node:path";
import { ReadingIndex } from "./generation";
import { importEditorial, batchSql, fileRepository } from "./offline-rounds";
import { source, dictionary } from "../tests/content-fixture";

export const lists = {
  format_version: 1 as const,
  vocab: source.vocab.map((v, i) => ({ ...v, jlpt_level: 3 as const, source_refs: [{ entry: i + 1, page: 1 }] })),
  grammar: source.grammar.map((g, i) => ({ ...g, jlpt_level: 3 as const, source_refs: [{ entry: i + 1, page: 2 }] })),
};
export const editorial = { format_version: 1, questions: [{ game: 2, grammar: source.grammar.map((g) => g.pattern), words: source.vocab.map((v) => ({ word: v.word, reading: v.reading })), examples: source.grammar.flatMap((g) => source.vocab.map((v) => ({ grammar: g.pattern, word: v.word, reading: v.reading, sentence: "例文です。" }))) }] };
describe("free local draft workflow", () => {
  const index = new ReadingIndex(dictionary);
  it("imports source-bound drafts without API credentials or live UUIDs", () => {
    const batch = importEditorial(editorial, lists, "synthetic", index);
    expect(batch.rounds[0].status).toBe("draft");
    expect(batch.rounds[0].vocab_ids[0]).not.toBe(source.vocab[0].id);
    expect(batch.catalog.vocab[0].word).toBe(source.vocab[0].word);
    expect(() => importEditorial({ ...editorial, questions: [{ ...editorial.questions[0], status: "approved" }] }, lists, "synthetic", index)).toThrow();
  });
  it("rejects unknown source words and incomplete example coverage", () => {
    const bad = structuredClone(editorial); bad.questions[0].words[0].word = "未知の項目";
    expect(() => importEditorial(bad, lists, "synthetic", index)).toThrow();
    const missing = structuredClone(editorial); missing.questions[0].examples.pop();
    expect(() => importEditorial(missing, lists, "synthetic", index)).toThrow();
  });
  it("re-imports identical authored choices with stable distributed answer positions", () => {
    const input = { format_version: 1, questions: [{ game: 1, prefix: "これは", suffix: "です。", words: source.vocab.map((v) => ({ word: v.word, reading: v.reading })), correctIndex: 0 }] };
    expect(importEditorial(input, lists, "synthetic", index)).toEqual(importEditorial(input, lists, "synthetic", index));
  });
  it("cannot export drafts as approved or unreviewed approval records", () => {
    const batch = importEditorial(editorial, lists, "synthetic", index);
    expect(() => batchSql(batch, "approved", index)).toThrow("No rows");
    batch.rounds[0].status = "approved";
    expect(() => batchSql(batch, "approved", index)).toThrow("timestamp");
  });
  it("keeps file reviews persistent and rejects stale or already-approved updates", async () => {
    await mkdir(".local/tests", { recursive: true });
    const dir = await mkdtemp(resolve(".local/tests/offline-"));
    const path = `${dir}/batch.json`;
    try {
      const { privateJson } = await import("./content-runtime");
      const batch = importEditorial(editorial, lists, "synthetic", index);
      await privateJson(path, batch);
      const repo = fileRepository(path), row = (await repo.list())[0];
      const update = { payload: row.payload as import("../../src/lib/game/content").G2Payload, vocab_ids: row.vocab_ids, grammar_ids: row.grammar_ids, status: "approved" as const, review_note: "checked", reviewed_at: "2026-01-02T00:00:00.000Z" };
      expect(await repo.update(row, update)).toBe(true);
      expect(await repo.update(row, update)).toBe(false);
      expect(await repo.list()).toEqual([]);
      expect(JSON.parse(await readFile(path, "utf8")).rounds[0].status).toBe("approved");
    } finally { await rm(dir, { recursive: true, force: true }); }
  });
});
