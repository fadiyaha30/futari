import { describe, expect, it } from "vitest";
import { ImportList, prepareLists, importSql } from "./lists";

import { syntheticInput } from "../tests/fixture";

describe("content import", () => {
  it("preserves distinct senses, Unicode sense markers and source references", () => {
    const input = syntheticInput();
    input.vocab.push({ ...input.vocab[0], meaning_en: "another sense", source_refs: [{ entry: 2, page: 4 }] });
    input.grammar.push({ ...input.grammar[0], pattern: "〜テスト用②", meaning_en: "sense two", source_refs: [{ entry: 2, page: 4 }] });
    const { lists, report } = prepareLists(input);
    expect(lists.vocab[0].meaning_en).toBe("synthetic owner's gloss\nanother sense");
    expect(lists.vocab[0].source_refs).toHaveLength(2);
    expect(lists.grammar).toHaveLength(2);
    expect(report).toMatchObject({ duplicate_rows_merged: 1, vocab_rows: 1, grammar_rows: 2, source_references: 4 });
  });
  it("normalizes NFC keys and merges repeated imports deterministically", () => {
    const input = syntheticInput();
    input.vocab[0].reading = "か\u3099";
    input.vocab.push({ ...input.vocab[0], reading: "が" });
    const first = prepareLists(input), second = prepareLists(first.lists);
    expect(first.lists.vocab).toHaveLength(1);
    expect(first.lists.vocab[0].source_refs).toHaveLength(1);
    expect(second.lists).toEqual(first.lists);
    expect(second.report.sha256).toBe(first.report.sha256);
  });
  it("rejects unresolved source notation and malformed rows before any SQL", () => {
    for (const reading of ["かな/かん", "かな(する)", "かな・かん", "abc", "漢字", "か な"]) {
      const input = syntheticInput(); input.vocab[0].reading = reading;
      expect(ImportList.safeParse(input).success).toBe(false);
    }
    const input = syntheticInput(); input.grammar[0].formation = "  ";
    expect(() => prepareLists(input)).toThrow();
    expect(() => prepareLists({ format_version: 1, vocab: [], grammar: [] })).toThrow("empty");
    expect(ImportList.safeParse({ ...syntheticInput(), extra: "unintended data" }).success).toBe(false);
  });
  it("rejects conflicting annotations instead of picking one", () => {
    const input = syntheticInput(); input.grammar.push({ ...input.grammar[0], formation: "different formation" });
    expect(() => prepareLists(input)).toThrow("Conflicting formation");
  });
  it("quotes SQL text, keeps writes atomic and excludes source metadata", () => {
    const input = syntheticInput(); input.vocab[0].meaning_en = "it's literal'); drop table vocab; -- \\n";
    const { lists, report } = prepareLists(input), sql = importSql(lists, report.sha256);
    expect(sql).toContain("literal''); drop table vocab; --");
    expect(sql).toContain("standard_conforming_strings = on");
    expect(sql).not.toContain("source_refs");
    expect(sql).not.toContain("public.rounds");
    expect(sql).toMatch(/\nbegin;[\s\S]*\ncommit;\n$/);
    expect(() => importSql(lists, "bad\ndigest")).toThrow("digest");
  });
});
