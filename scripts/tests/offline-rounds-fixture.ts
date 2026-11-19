import { writeFile } from "node:fs/promises";
import { source, dictionary } from "./content-fixture";
import { importEditorial, batchSql } from "../lib/offline-rounds";
import { ReadingIndex } from "../lib/generation";

// Synthetic data only, executed in a fresh disposable CI database.
const lists = { format_version: 1 as const,
  vocab: source.vocab.map((v, i) => ({ ...v, jlpt_level: 3 as const, source_refs: [{ entry: i + 1, page: 1 }] })),
  grammar: source.grammar.map((g, i) => ({ ...g, jlpt_level: 3 as const, source_refs: [{ entry: i + 1, page: 2 }] })),
};
const editorial = { format_version: 1, questions: [{ game: 2, grammar: source.grammar.map((g) => g.pattern), words: source.vocab.map((v) => ({ word: v.word, reading: v.reading })), examples: source.grammar.flatMap((g) => source.vocab.map((v) => ({ grammar: g.pattern, word: v.word, reading: v.reading, sentence: "例文です。" }))) }] };
const index = new ReadingIndex(dictionary), batch = importEditorial(editorial, lists, "synthetic", index);
const literal = "owner's note'); drop table public.vocab; -- $$ \\n";
batch.rounds[0].review_note = literal;
await writeFile("/tmp/futari-rounds-draft-test.sql", batchSql(batch, "draft", index));
batch.rounds[0].status = "approved";
batch.rounds[0].reviewed_at = "2026-01-01T00:00:00.000Z";
await writeFile("/tmp/futari-rounds-approved-test.sql", batchSql(batch, "approved", index));
const quote = (s: string) => `'${s.replaceAll("'", "''")}'`;
await writeFile("/tmp/futari-rounds-setup-test.sql", `
do $$ begin if current_database()<>'futari_rounds_test' then raise exception 'Synthetic test database required'; end if; end $$;
create type public.round_status as enum ('draft','approved','rejected');
create table public.vocab(id uuid primary key, word text, reading text, meaning_en text);
create table public.grammar(id uuid primary key, pattern text, meaning_en text, formation text);
create table public.rounds(id uuid primary key, game smallint, status public.round_status, payload jsonb, vocab_ids uuid[],grammar_ids uuid[],generated_by text,review_note text,reviewed_at timestamptz);
${source.vocab.map((v) => `insert into public.vocab values (${quote(v.id)},${quote(v.word)},${quote(v.reading)},${quote(v.meaning_en)});`).join("\n")}
${source.grammar.map((g) => `insert into public.grammar values (${quote(g.id)},${quote(g.pattern)},${quote(g.meaning_en)},${quote(g.formation)});`).join("\n")}
update public.grammar set formation='source mismatch';
`);
await writeFile("/tmp/futari-rounds-restore-test.sql", `
do $$ begin if exists(select 1 from public.rounds) then raise exception 'Rollback failed'; end if; end $$;
${source.grammar.map((g) => `update public.grammar set formation=${quote(g.formation)} where id=${quote(g.id)};`).join("\n")}
`);
await writeFile("/tmp/futari-rounds-check-test.sql", `
do $rounds_check$ declare r public.rounds; g jsonb; v jsonb; begin
  select * into strict r from public.rounds;
  if r.status<>'approved' then raise exception 'Approval did not persist'; end if;
  if r.review_note<>${quote(literal)} then raise exception 'SQL literal changed'; end if;
  if cardinality(r.vocab_ids)<>3 or cardinality(r.grammar_ids)<>3 then raise exception 'Lost source references'; end if;
  if (select count(*) from jsonb_each(r.payload->'examples'))<>9 then raise exception 'Lost examples'; end if;
  for g in select value from jsonb_array_elements(r.payload->'grammar') loop
    if not exists(select 1 from public.grammar where id=(g->>'id')::uuid) then raise exception 'Local grammar ID leaked'; end if;
    for v in select value from jsonb_array_elements(r.payload->'vocab') loop
      if not exists(select 1 from public.vocab where id=(v->>'id')::uuid) then raise exception 'Local vocabulary ID leaked'; end if;
      if not (r.payload->'examples' ? ((g->>'id') || ':' || (v->>'id'))) then raise exception 'Example key not remapped'; end if;
    end loop;
  end loop;
end $rounds_check$;
`);
