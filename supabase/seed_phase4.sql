-- Public specification samples only. Idempotent; preserves reviewed rounds.
-- Fixture SHA-256: 5d9ffda798ce013a84c2a5333948ff50f7d76fdabb385fd68900a60b23584f36
-- Existing vocabulary/pattern rows are reused and payload IDs rebound to them.
do $seed$
declare
  p jsonb := $payload${"grammar": [{"id": "20000000-0000-4000-8000-000000000001", "pattern": "〜ことにする", "meaning": "to decide to ~"}, {"id": "20000000-0000-4000-8000-000000000002", "pattern": "〜ようにする", "meaning": "to make an effort to ~"}, {"id": "20000000-0000-4000-8000-000000000003", "pattern": "〜つもりだ", "meaning": "to intend to ~"}], "vocab": [{"id": "20000000-0000-4000-8000-000000000004", "word": "節約する", "reading": "せつやくする", "meaning": "to save, to economize"}, {"id": "20000000-0000-4000-8000-000000000005", "word": "準備する", "reading": "じゅんびする", "meaning": "to prepare"}, {"id": "20000000-0000-4000-8000-000000000006", "word": "確認する", "reading": "かくにんする", "meaning": "to confirm, to check"}], "examples": {"20000000-0000-4000-8000-000000000001:20000000-0000-4000-8000-000000000004": "来月から、食費を節約することにしました。", "20000000-0000-4000-8000-000000000001:20000000-0000-4000-8000-000000000005": "明日の会議のために、今夜準備することにしました。", "20000000-0000-4000-8000-000000000001:20000000-0000-4000-8000-000000000006": "送る前に、住所を確認することにしました。", "20000000-0000-4000-8000-000000000002:20000000-0000-4000-8000-000000000004": "毎月、少しずつ節約するようにしています。", "20000000-0000-4000-8000-000000000002:20000000-0000-4000-8000-000000000005": "忘れ物をしないように、前の日に準備するようにしています。", "20000000-0000-4000-8000-000000000002:20000000-0000-4000-8000-000000000006": "出かける前に、鍵を確認するようにしています。", "20000000-0000-4000-8000-000000000003:20000000-0000-4000-8000-000000000004": "旅行のために、今月は節約するつもりです。", "20000000-0000-4000-8000-000000000003:20000000-0000-4000-8000-000000000005": "面接までに、必要な書類を準備するつもりです。", "20000000-0000-4000-8000-000000000003:20000000-0000-4000-8000-000000000006": "明日の朝、予約を確認するつもりです。"}}$payload$::jsonb;
  gs jsonb; vs jsonb; gm jsonb; vm jsonb; ex jsonb;
begin
  insert into public.grammar (id, pattern, meaning_en)
    select (item->>'id')::uuid, item->>'pattern', item->>'meaning'
    from jsonb_array_elements(p->'grammar') item where true
    on conflict (pattern) do nothing;
  insert into public.vocab (id, word, reading, meaning_en)
    select (item->>'id')::uuid, item->>'word', item->>'reading', item->>'meaning'
    from jsonb_array_elements(p->'vocab') item where true
    on conflict (word, reading) do nothing;
  select jsonb_agg(item || jsonb_build_object('id', g.id) order by ord),
    jsonb_object_agg(item->>'id', g.id::text) into gs, gm
    from jsonb_array_elements(p->'grammar') with ordinality as src(item, ord)
    join public.grammar g on g.pattern = item->>'pattern';
  select jsonb_agg(item || jsonb_build_object('id', v.id) order by ord),
    jsonb_object_agg(item->>'id', v.id::text) into vs, vm
    from jsonb_array_elements(p->'vocab') with ordinality as src(item, ord)
    join public.vocab v on v.word = item->>'word' and v.reading = item->>'reading';
  select jsonb_object_agg((gm->>split_part(key, ':', 1)) || ':' || (vm->>split_part(key, ':', 2)), value)
    into ex from jsonb_each(p->'examples');
  p := jsonb_build_object('grammar', gs, 'vocab', vs, 'examples', ex);
  insert into public.rounds (id, game, status, payload, grammar_ids, vocab_ids, generated_by, review_note, reviewed_at)
    values ('f5b2c47e-f3f4-416d-bf6c-8a746993f302', 2, 'approved', p,
      array(select (item->>'id')::uuid from jsonb_array_elements(gs) item),
      array(select (item->>'id')::uuid from jsonb_array_elements(vs) item),
      'manual:spec-phase4', 'Specification sample with all nine examples', now())
    on conflict (id) do nothing;
end;
$seed$;

insert into public.rounds (id, game, status, payload, generated_by, review_note, reviewed_at)
values ('f5b2c47e-f3f4-416d-bf6c-8a746993f303', 3, 'approved',
  $payload${"prompt": "動物を全部選んでください。", "promptEn": "Choose all the animals.", "choices": [{"text": "犬", "reading": "いぬ", "meaning": "dog", "correct": true}, {"text": "猫", "reading": "ねこ", "meaning": "cat", "correct": true}, {"text": "卵", "reading": "たまご", "meaning": "egg", "correct": false}, {"text": "水", "reading": "みず", "meaning": "water", "correct": false}]}$payload$::jsonb,
  'manual:spec-phase4', 'Specification sample plus water for four-outcome acceptance', now())
on conflict (id) do nothing;
