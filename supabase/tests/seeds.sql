-- Only the isolated CI database. Existing IDs must be reused, not overwritten.
\set ON_ERROR_STOP on
begin;
insert into grammar (id, pattern, meaning_en) values
 ('00000000-0000-4000-8000-000000000098', '〜ことにする', 'existing owner meaning');
insert into vocab (id, word, reading, meaning_en) values
 ('00000000-0000-4000-8000-000000000099', '節約する', 'せつやくする', 'existing owner meaning');
\ir ../seed_game1.sql
\ir ../seed_phase4.sql
update rounds set review_note = 'owner review preserved' where id = 'f5b2c47e-f3f4-416d-bf6c-8a746993f302';
\ir ../seed_phase4.sql
do $check$
declare p jsonb;
begin
 select payload into p from rounds where id = 'f5b2c47e-f3f4-416d-bf6c-8a746993f302';
 if p is null or jsonb_array_length(p->'grammar') <> 3 or jsonb_array_length(p->'vocab') <> 3
   or (select count(*) from jsonb_object_keys(p->'examples')) <> 9 then raise exception 'invalid Game 2 seed'; end if;
 if exists (select 1 from jsonb_array_elements(p->'grammar') g cross join jsonb_array_elements(p->'vocab') v
   where coalesce(trim(p->'examples'->>((g->>'id') || ':' || (v->>'id'))), '') = '') then raise exception 'missing example'; end if;
 if not exists (select 1 from jsonb_array_elements(p->'grammar') g where g->>'id' = '00000000-0000-4000-8000-000000000098') then raise exception 'existing grammar ID not reused'; end if;
 if not exists (select 1 from jsonb_array_elements(p->'vocab') v where v->>'id' = '00000000-0000-4000-8000-000000000099') then raise exception 'existing vocab ID not reused'; end if;
 if (select review_note <> 'owner review preserved' from rounds where id = 'f5b2c47e-f3f4-416d-bf6c-8a746993f302') then raise exception 'review overwritten'; end if;
 if (select meaning_en <> 'existing owner meaning' from grammar where id = '00000000-0000-4000-8000-000000000098') then raise exception 'owner row overwritten'; end if;
 if (select count(*) <> 3 from rounds) then raise exception 'seed is not idempotent'; end if;
end;
$check$;
rollback;
