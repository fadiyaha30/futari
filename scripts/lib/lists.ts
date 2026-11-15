import { createHash } from "node:crypto";
import { z } from "zod";

const text = z.string().trim().min(1).max(12000).refine((s) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s), "Control characters are not allowed");
const key = text.max(300).transform((s) => s.normalize("NFC"));
const refs = z.array(z.object({ entry: z.number().int().positive(), page: z.number().int().positive() }).strict()).min(1);
const vocab = z.object({
  word: key.refine((s) => !/[\/・]|\(する\)/.test(s), "Resolve alternate spellings and optional notation first"),
  reading: key.refine((s) => !/[\s\/・A-Za-z\p{Script=Han}]|\(する\)/u.test(s), "Supply one kana reading"),
  meaning_en: text,
  part_of_speech: text.nullable().default(null),
  jlpt_level: z.literal(3),
  source_refs: refs,
}).strict();
const grammar = z.object({
  pattern: key,
  meaning_en: text,
  formation: text,
  jlpt_level: z.literal(3),
  source_refs: refs,
}).strict();
export const ImportList = z.object({ format_version: z.literal(1), vocab: z.array(vocab), grammar: z.array(grammar) }).strict();
export type ImportList = z.infer<typeof ImportList>;

/** Merge complete gloss lines, preserving their order and distinct senses. */
export function mergeMeanings(a: string, b: string) {
  return [...new Set([...a.split("\n"), ...b.split("\n")].map((s) => s.trim()).filter(Boolean))].join("\n");
}
export function prepareLists(input: unknown) {
  const parsed = ImportList.parse(input);
  let duplicates = 0;
  function merge<T extends { meaning_en: string; source_refs: { entry: number; page: number }[] }>(items: T[], identity: (row: T) => string) {
    const map = new Map<string, T>();
    for (const row of items) {
      const id = identity(row), previous = map.get(id);
      if (!previous) { map.set(id, { ...row }); continue; }
      duplicates++;
      // Do not silently choose between conflicting formation/POS annotations.
      for (const field of ["formation", "part_of_speech"] as const) {
        const a = (previous as Record<string, unknown>)[field], b = (row as Record<string, unknown>)[field];
        if (a && b && a !== b) throw new Error(`Conflicting ${field} annotations at source entries ${previous.source_refs[0].entry} and ${row.source_refs[0].entry}`);
        if (!a && b) (previous as Record<string, unknown>)[field] = b;
      }
      previous.meaning_en = mergeMeanings(previous.meaning_en, row.meaning_en);
      previous.source_refs = [...previous.source_refs, ...row.source_refs].filter((ref, i, all) => all.findIndex((r) => r.entry === ref.entry && r.page === ref.page) === i);
    }
    return [...map.values()];
  }
  const lists: ImportList = { format_version: 1, vocab: merge(parsed.vocab, (r) => JSON.stringify([r.word, r.reading])), grammar: merge(parsed.grammar, (r) => r.pattern) };
  if (!lists.vocab.length && !lists.grammar.length) throw new Error("The import is empty");
  const digest = createHash("sha256").update(JSON.stringify(lists)).digest("hex");
  return { lists, report: { format_version: 1, mode: "dry-run", vocab_rows: lists.vocab.length, grammar_rows: lists.grammar.length, duplicate_rows_merged: duplicates, source_references: [...lists.vocab, ...lists.grammar].reduce((n, row) => n + row.source_refs.length, 0), sha256: digest } };
}

/** Atomic SQL for the owner SQL editor. No network, secrets or session changes.
 * Existing IDs and annotations survive; glosses are merged rather than replaced.
 */
export function importSql(lists: ImportList, digest: string) {
  if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error("Invalid input digest");
  const data = JSON.stringify({
    vocab: lists.vocab.map((r) => ({ word: r.word, reading: r.reading, meaning_en: r.meaning_en, part_of_speech: r.part_of_speech, jlpt_level: r.jlpt_level })),
    grammar: lists.grammar.map((r) => ({ pattern: r.pattern, meaning_en: r.meaning_en, formation: r.formation, jlpt_level: r.jlpt_level })),
  }).replaceAll("'", "''");
  return `-- Futari content import. Private data: do not commit this file.\n-- Canonical input SHA-256: ${digest}\nbegin;\nset local standard_conforming_strings = on;\nset local lock_timeout = '5s';\nset local statement_timeout = '60s';\ncreate temporary table futari_import_payload (data jsonb) on commit drop;\ninsert into futari_import_payload values ('${data}'::jsonb);\n\ncreate or replace function pg_temp.futari_merge_glosses(a text, b text)\nreturns text language sql immutable as $$\n  select string_agg(value, E'\\n' order by first_seen) from (\n    select btrim(value) as value, min(ord) as first_seen\n    from unnest(string_to_array(a, E'\\n') || string_to_array(b, E'\\n')) with ordinality as gloss(value, ord)\n    where btrim(value) <> '' group by btrim(value)\n  ) merged;\n$$;\n\ninsert into public.vocab (word, reading, meaning_en, part_of_speech, jlpt_level)\nselect v.word, v.reading, v.meaning_en, v.part_of_speech, v.jlpt_level\nfrom futari_import_payload p cross join lateral jsonb_to_recordset(p.data->'vocab') as v(word text, reading text, meaning_en text, part_of_speech text, jlpt_level smallint)\non conflict (word, reading) do update set\n  meaning_en = pg_temp.futari_merge_glosses(vocab.meaning_en, excluded.meaning_en),\n  part_of_speech = coalesce(nullif(vocab.part_of_speech, ''), excluded.part_of_speech);\n\ninsert into public.grammar (pattern, meaning_en, formation, jlpt_level)\nselect g.pattern, g.meaning_en, g.formation, g.jlpt_level\nfrom futari_import_payload p cross join lateral jsonb_to_recordset(p.data->'grammar') as g(pattern text, meaning_en text, formation text, jlpt_level smallint)\non conflict (pattern) do update set\n  meaning_en = pg_temp.futari_merge_glosses(grammar.meaning_en, excluded.meaning_en),\n  formation = coalesce(nullif(grammar.formation, ''), excluded.formation);\n\n-- Counts describe this input, including already-existing natural keys.\nselect jsonb_array_length(data->'vocab') as vocab_input_rows, jsonb_array_length(data->'grammar') as grammar_input_rows from futari_import_payload;\ncommit;\n`;
}
