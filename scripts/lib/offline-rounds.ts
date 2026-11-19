import { createHash } from "node:crypto";
import { readFile, open, unlink } from "node:fs/promises";
import { z } from "zod";
import type { ImportList } from "./lists";
import { Catalog, draftId, materialize, validateDraft, type ReadingIndex } from "./generation";
import { G1Payload, G3Payload } from "../../src/lib/game/content";
import { privateJson } from "./content-runtime";
import type { ReviewRepository } from "./review";

const word = z.object({ word: z.string().min(1), reading: z.string().min(1) }).strict();
export const EditorialFile = z.object({ format_version: z.literal(1), questions: z.array(z.discriminatedUnion("game", [
  z.object({ game: z.literal(1), prefix: z.string(), suffix: z.string().min(1), words: z.array(word).length(3), correctIndex: z.number().int().min(0).max(2) }).strict(),
  z.object({ game: z.literal(2), grammar: z.array(z.string().min(1)).length(3), words: z.array(word).length(3), examples: z.array(z.object({ grammar: z.string(), word: z.string(), reading: z.string(), sentence: z.string().min(1) }).strict()).length(9) }).strict(),
  z.object({ game: z.literal(3), prompt: z.string().min(1), promptEn: z.string().min(1), choices: z.array(word.extend({ correct: z.boolean() }).strict()).min(3).max(6) }).strict(),
])).min(1).max(500) }).strict();
const row = z.object({
  id: z.string().uuid(), game: z.union([z.literal(1), z.literal(2), z.literal(3)]), status: z.enum(["draft", "approved", "rejected"]), payload: z.unknown(),
  vocab_ids: z.array(z.string().uuid()), grammar_ids: z.array(z.string().uuid()), generated_by: z.literal("manual:chat-draft"), review_note: z.string().nullable(), reviewed_at: z.string().nullable(),
});
export const LocalBatch = z.object({ format_version: z.literal(1), source_sha256: z.string(), dictionary_date: z.string(), catalog: Catalog, rounds: z.array(row).min(1) });
export type LocalBatch = z.infer<typeof LocalBatch>;

function sourceId(kind: string, key: unknown) { return draftId(1, { kind, key }); }
function arrange<T>(items: T[], seed: unknown, key: (item: T) => string) {
  const rank = (item: T) => createHash("sha256").update(JSON.stringify([seed, key(item)])).digest("hex");
  return [...items].sort((a, b) => rank(a).localeCompare(rank(b)));
}
export function localCatalog(lists: ImportList): Catalog {
  return {
    vocab: lists.vocab.map((v) => ({ id: sourceId("vocab", [v.word, v.reading]), word: v.word, reading: v.reading, meaning_en: v.meaning_en, part_of_speech: v.part_of_speech })),
    grammar: lists.grammar.map((g) => ({ id: sourceId("grammar", g.pattern), pattern: g.pattern, meaning_en: g.meaning_en, formation: g.formation })),
  };
}
export function importEditorial(input: unknown, lists: ImportList, digest: string, dictionary: ReadingIndex): LocalBatch {
  const editorial = EditorialFile.parse(input), catalog = localCatalog(lists);
  function lookup(w: z.infer<typeof word>) {
    const found = catalog.vocab.find((v) => v.word === w.word && v.reading === w.reading);
    if (!found) throw new Error("Vocabulary not present in source list");
    return found;
  }
  const rounds = editorial.questions.map((q) => {
    let payload: unknown;
    if (q.game === 1) {
      const vocab = q.words.map(lookup);
      // The intended target goes first in the selected source, regardless of option order.
      const selected = { vocab: [vocab[q.correctIndex], ...vocab.filter((_, i) => i !== q.correctIndex)], grammar: [] };
      payload = materialize(1, { prefix: q.prefix, suffix: q.suffix, optionIds: vocab.map((v) => v.id), correctIndex: q.correctIndex }, selected);
    } else if (q.game === 2) {
      const grammar = q.grammar.map((pattern) => {
        const g = catalog.grammar.find((g) => g.pattern === pattern);
        if (!g) throw new Error("Grammar not present in source list");
        return g;
      });
      payload = materialize(2, { examples: q.examples.map((e) => {
        const g = grammar.find((g) => g.pattern === e.grammar);
        if (!g) throw new Error("Unknown example grammar");
        return { grammarId: g.id, vocabId: lookup(e).id, sentence: e.sentence };
      }) }, { vocab: q.words.map(lookup), grammar });
    } else {
      payload = materialize(3, { prompt: q.prompt, promptEn: q.promptEn, choices: q.choices.map((c) => ({ vocabId: lookup(c).id, correct: c.correct })) }, catalog);
    }
    // Distribute answer positions without repeating a hand-authored ordering.
    // Content-seeded ordering stays identical when the same draft is re-imported.
    if (q.game === 1) {
      const p = G1Payload.parse(payload);
      const options = arrange(p.options, q, (o) => JSON.stringify([o.gloss.word, o.gloss.reading]));
      payload = { ...p, options, correctIndex: options.findIndex((o) => o.text === p.sentence) };
    } else if (q.game === 3) {
      const p = G3Payload.parse(payload);
      payload = { ...p, choices: arrange(p.choices, q, (c) => JSON.stringify([c.text, c.reading])) };
    }
    const checked = validateDraft(q.game, payload, catalog, dictionary);
    // Identity is based on the authored data, not a random Game 1 shuffle.
    return { id: draftId(q.game, q), game: q.game, status: "draft" as const, ...checked, generated_by: "manual:chat-draft" as const, review_note: null, reviewed_at: null };
  });
  if (new Set(rounds.map((r) => r.id)).size !== rounds.length) throw new Error("Duplicate authored questions");
  return { format_version: 1, source_sha256: digest, dictionary_date: dictionary.date, catalog, rounds };
}

export async function readLocalBatch(path: string) { return LocalBatch.parse(JSON.parse(await readFile(path, "utf8"))); }
export function fileRepository(path: string): ReviewRepository {
  return {
    async list() { return (await readLocalBatch(path)).rounds.filter((r) => r.status === "draft").slice(0, 100) as Awaited<ReturnType<ReviewRepository["list"]>>; },
    async get(id) {
      const r = (await readLocalBatch(path)).rounds.find((r) => r.id === id && r.status === "draft");
      return r ? { ...r, status: "draft" } : null;
    },
    async update(previous, update) {
      // A short exclusive lock prevents overlapping review processes from losing edits.
      let lock;
      try { lock = await open(`${path}.lock`, "wx", 0o600); }
      catch (e) { if ((e as NodeJS.ErrnoException).code === "EEXIST") return false; throw e; }
      try {
        const batch = await readLocalBatch(path);
        const current = batch.rounds.find((r) => r.id === previous.id);
        if (!current || current.status !== "draft" || current.reviewed_at !== previous.reviewed_at) return false;
        Object.assign(current, update);
        await privateJson(path, batch);
        return true;
      } finally { await lock.close(); await unlink(`${path}.lock`); }
    },
  };
}

/** Export reviewed statuses as-is. Local source IDs are remapped to real UUIDs
 * inside one transaction; synthetic IDs never enter Game 2 database payloads. */
export function batchSql(batch: LocalBatch, status: "draft" | "approved", dictionary: ReadingIndex) {
  const chosen = batch.rounds.filter((r) => r.status === status);
  if (!chosen.length) throw new Error("No rows with requested status");
  const ids = new Set(chosen.flatMap((r) => [...r.vocab_ids, ...r.grammar_ids]));
  const vocabulary = batch.catalog.vocab.filter((v) => ids.has(v.id));
  const grammar = batch.catalog.grammar.filter((g) => ids.has(g.id));
  for (const r of chosen) {
    const checked = validateDraft(r.game, r.payload, batch.catalog, dictionary);
    if (JSON.stringify([...checked.vocab_ids].sort()) !== JSON.stringify([...r.vocab_ids].sort()) || JSON.stringify([...checked.grammar_ids].sort()) !== JSON.stringify([...r.grammar_ids].sort())) throw new Error("Source references are stale");
    if (status === "approved" && !r.reviewed_at) throw new Error("Approval has no review timestamp");
  }
  const content = JSON.stringify({ vocab: vocabulary, grammar, rounds: chosen }).replaceAll("'", "''");
  const hash = createHash("sha256").update(content).digest("hex");
  return `-- Private Futari question export; do not commit. SHA-256 ${hash}
begin;
set local standard_conforming_strings = on;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
create temporary table futari_draft_batch(data jsonb) on commit drop;
insert into futari_draft_batch values ('${content}'::jsonb);
create temporary table futari_vocab_map on commit drop as
select x->>'id' as local_id, v.id as actual_id
from futari_draft_batch b cross join lateral jsonb_array_elements(b.data->'vocab') x
join public.vocab v on v.word=x->>'word' and v.reading=x->>'reading' and v.meaning_en=x->>'meaning_en';
create temporary table futari_grammar_map on commit drop as
select x->>'id' as local_id, g.id as actual_id
from futari_draft_batch b cross join lateral jsonb_array_elements(b.data->'grammar') x
join public.grammar g on g.pattern=x->>'pattern' and g.meaning_en=x->>'meaning_en' and g.formation=x->>'formation';
do $$
declare r jsonb; p jsonb;
begin
  if (select count(*) from futari_vocab_map) <> (select jsonb_array_length(data->'vocab') from futari_draft_batch)
    or (select count(*) from futari_grammar_map) <> (select jsonb_array_length(data->'grammar') from futari_draft_batch) then
    raise exception 'Source keys/annotations differ. No questions imported.';
  end if;
  for r in select value from futari_draft_batch b cross join lateral jsonb_array_elements(b.data->'rounds') loop
    p := r->'payload';
    if (r->>'game')::int=2 then
      p := jsonb_set(p, '{vocab}', (select jsonb_agg(jsonb_set(item, '{id}', to_jsonb(m.actual_id)) order by ord)
        from jsonb_array_elements(p->'vocab') with ordinality a(item,ord) join futari_vocab_map m on m.local_id=item->>'id'));
      p := jsonb_set(p, '{grammar}', (select jsonb_agg(jsonb_set(item, '{id}', to_jsonb(m.actual_id)) order by ord)
        from jsonb_array_elements(p->'grammar') with ordinality a(item,ord) join futari_grammar_map m on m.local_id=item->>'id'));
      p := jsonb_set(p, '{examples}', (select jsonb_object_agg(g.actual_id::text || ':' || v.actual_id::text, e.value)
        from jsonb_each(p->'examples') e join futari_grammar_map g on g.local_id=split_part(e.key, ':', 1)
        join futari_vocab_map v on v.local_id=split_part(e.key, ':', 2)));
    end if;
    if r->>'status'='approved' and exists(select 1 from public.rounds old
      where old.id=(r->>'id')::uuid and old.status='draft' and (old.payload<>p or old.reviewed_at is not null or old.generated_by<>r->>'generated_by')) then
      raise exception 'Existing database draft differs or was reviewed. Reconcile it before approving.';
    end if;
    insert into public.rounds(id,game,status,payload,vocab_ids,grammar_ids,generated_by,review_note,reviewed_at)
    values ((r->>'id')::uuid,(r->>'game')::smallint,(r->>'status')::public.round_status,p,
      array(select m.actual_id from jsonb_array_elements_text(r->'vocab_ids') x join futari_vocab_map m on m.local_id=x.value),
      array(select m.actual_id from jsonb_array_elements_text(r->'grammar_ids') x join futari_grammar_map m on m.local_id=x.value),
      r->>'generated_by',r->>'review_note',(r->>'reviewed_at')::timestamptz)
    on conflict (id) do update set status=excluded.status, review_note=excluded.review_note, reviewed_at=excluded.reviewed_at
      where rounds.status='draft' and rounds.reviewed_at is null and rounds.payload=excluded.payload
        and rounds.generated_by=excluded.generated_by and excluded.status='approved';
  end loop;
end $$;
commit;
`;
}
