do $import_check$
declare v vocab; g grammar;
begin
 select * into strict v from vocab where word='試験用語' and reading='しけんようご';
 select * into strict g from grammar where pattern='〜テスト用①';
 if v.id <> '00000000-0000-4000-8000-000000000091' or v.part_of_speech <> 'owner POS'
  or v.meaning_en <> E'existing gloss\nsynthetic owner''s gloss\nanother sense' then raise exception 'vocab merge lost identity, gloss or annotation'; end if;
 if g.id <> '00000000-0000-4000-8000-000000000092' or g.formation <> 'owner formation'
  or g.meaning_en <> E'existing grammar gloss\nsynthetic sense one' then raise exception 'grammar merge lost identity, gloss or annotation'; end if;
 if (select count(*) from vocab) <> 2 or (select count(*) from grammar) <> 2 then raise exception 'import not idempotent'; end if;
 if (select meaning_en from vocab where reading='しけんよう') <> $quote$literal'); drop table public.vocab; -- \n $$$quote$ then raise exception 'SQL literal changed'; end if;
 if (select formation from grammar where pattern='〜テスト用②') <> 'N + テスト用' then raise exception 'formation not inserted'; end if;
 if exists(select 1 from rounds) then raise exception 'import created playable rounds'; end if;
end;
$import_check$;
