-- Run only against the disposable CI database after all migrations.
\set ON_ERROR_STOP on
begin;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to authenticated;
create function public.test_assert(ok boolean, message text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'assertion failed: %', message; end if; end; $$;
create function public.expect_error(statement text, expected text, message text default null)
returns void language plpgsql as $$
begin
  begin execute statement;
  exception when others then
    if sqlstate = expected and (message is null or position(message in sqlerrm) > 0) then return; end if;
    raise;
  end;
  raise exception 'expected SQLSTATE %', expected;
end; $$;
insert into auth.users values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000003');
insert into rounds (id, game, status, payload) values
  ('00000000-0000-4000-8000-000000000010', 1, 'approved', '{}');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
select out_room_id as room_id, out_pin as pin from create_room() \gset
\set lobby '{"stage":"lobby","round":0,"played":[],"log":[]}'
\set choosing '{"stage":"g1.choose","round":1,"roundId":"00000000-0000-4000-8000-000000000010","data":{},"played":["00000000-0000-4000-8000-000000000010"],"log":[]}'
\set chooseview '{"kind":"g1.choose","round":1,"options":["a","b","c"]}'
\set result '{"stage":"g1.result","round":1,"roundId":"00000000-0000-4000-8000-000000000010","choice":1,"data":{},"played":["00000000-0000-4000-8000-000000000010"],"log":[{"game":1,"review":[]}]}'
\set resultview '{"kind":"g1.result","round":1,"options":[],"selected":1,"correct":0}'
select test_assert(set_room_teacher_name(:'room_id', ' 高橋先生 ') = '高橋', 'host saves normalized display name');
select test_assert((select teacher_name = '高橋' from rooms where id = :'room_id'), 'name persists on room');
select test_assert(set_room_teacher_name(:'room_id', 'takahashi') = 'takahashi', 'roman spelling is preserved');
select test_assert(set_room_teacher_name(:'room_id', '高橋') = '高橋', 'host chooses kanji spelling');
select expect_error(format('select set_room_teacher_name(%L::uuid, %L)', :'room_id', '先生'), '22023');
select expect_error(format('select set_room_teacher_name(%L::uuid, %L)', :'room_id', '　 '), '22023');
select expect_error(format('select set_room_teacher_name(%L::uuid, %L)', :'room_id', repeat('あ', 33)), '22023');
select expect_error(format('select set_room_teacher_name(%L::uuid, %L)', :'room_id', E'高\n橋'), '22023');
select test_assert((read_host_session(:'room_id')->>'seq')::int = 0, 'name does not alter gameplay sequence');
select test_assert(save_host_session(:'room_id', 0, :'lobby', '{"kind":"lobby"}') = 1, 'initial save');
select test_assert(save_host_session(:'room_id', 1, :'choosing', :'chooseview') = 2, 'start round');
select test_assert(save_host_session(:'room_id', 1, :'choosing', :'chooseview') = 2, 'exact retry is idempotent');
select expect_error(format('select save_host_session(%L::uuid, 0, %L::jsonb, %L::jsonb)', :'room_id', :'lobby', '{"kind":"lobby"}'), '40001');
select expect_error(format('select join_room(%L)', :'pin'), 'P0001', 'cannot join your own room');
-- A result insert failure must roll back the snapshot AND public view/seq.
select expect_error(format('select save_host_session(%L::uuid, 2, %L::jsonb, %L::jsonb, %L::uuid, 1::smallint, %L::jsonb)', :'room_id', :'result', :'resultview', '00000000-0000-4000-8000-000000000099', '{}'), '23503');
select test_assert((read_host_session(:'room_id')->>'seq')::int = 2, 'failed commit kept seq');
select test_assert(read_host_session(:'room_id')->'host_state' = :'choosing'::jsonb, 'failed commit kept host snapshot');
select test_assert(read_host_session(:'room_id')->'guest_view' = :'chooseview'::jsonb, 'failed commit kept public view');
-- Learner may join/read its room but cannot fetch any answer-bearing content.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000002', true);
select test_assert(join_room(:'pin') = :'room_id'::uuid, 'learner joins');
select test_assert(join_room(:'pin') = :'room_id'::uuid, 'same learner can rejoin');
select test_assert((select count(*) = 1 from rooms), 'learner reads own room');
select test_assert((select teacher_name = '高橋' from rooms where id = :'room_id'), 'learner sees chosen teacher name');
select expect_error(format('select set_room_teacher_name(%L::uuid, %L)', :'room_id', '別名'), '42501');
select test_assert((select count(*) = 0 from room_snapshots), 'learner cannot read snapshots');
select test_assert((select count(*) = 0 from rounds), 'learner cannot read answer payloads');
select test_assert((select count(*) = 0 from room_results), 'no pre-submit results');
select test_assert(read_host_session(:'room_id') is null, 'host read RPC reveals nothing to learner');
select expect_error(format('select save_host_session(%L::uuid, 2, %L::jsonb, %L::jsonb)', :'room_id', :'lobby', '{"kind":"lobby"}'), '42501');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000003', true);
select expect_error(format('select join_room(%L)', :'pin'), 'P0001', 'room is full');
select test_assert((select count(*) = 0 from rooms), 'third person cannot read room');
select test_assert(read_host_session(:'room_id') is null, 'third person cannot read host state');
-- Host grading and exact retries insert one result only.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000001', true);
select test_assert(save_host_session(:'room_id', 2, :'result', :'resultview', '00000000-0000-4000-8000-000000000010', 1::smallint, jsonb_build_object('view', :'resultview'::jsonb)) = 3, 'submit commit');
select test_assert(save_host_session(:'room_id', 2, :'result', :'resultview', '00000000-0000-4000-8000-000000000010', 1::smallint, jsonb_build_object('view', :'resultview'::jsonb)) = 3, 'submit retry');
select test_assert((select count(*) = 1 from room_results), 'one result per round');
select test_assert((read_host_session(:'room_id')->>'seq')::int = 3, 'result restores with committed seq');
-- Reusing the same content is a new occurrence, not a duplicate result.
select test_assert(save_host_session(:'room_id', 3, jsonb_set(:'choosing'::jsonb, '{round}', '2'), jsonb_set(:'chooseview'::jsonb, '{round}', '2')) = 4, 'repeat content starts next occurrence');
select test_assert(save_host_session(:'room_id', 4, jsonb_set(:'result'::jsonb, '{round}', '2'), jsonb_set(:'resultview'::jsonb, '{round}', '2'), '00000000-0000-4000-8000-000000000010', 1::smallint, jsonb_build_object('view', jsonb_set(:'resultview'::jsonb, '{round}', '2'))) = 5, 'repeat result commit');
select test_assert(save_host_session(:'room_id', 4, jsonb_set(:'result'::jsonb, '{round}', '2'), jsonb_set(:'resultview'::jsonb, '{round}', '2'), '00000000-0000-4000-8000-000000000010', 1::smallint, jsonb_build_object('view', jsonb_set(:'resultview'::jsonb, '{round}', '2'))) = 5, 'repeat retry is idempotent');
select test_assert((select count(*) = 2 from room_results), 'two occurrences have two results');
select test_assert((select count(distinct view_seq) = 2 from room_results), 'result sequences are unique');
select test_assert(save_host_session(:'room_id', 5, '{"stage":"ended","round":1,"played":[],"log":[]}', '{"kind":"ended","recap":{"games":[],"review":[]}}') = 6, 'close commit');
select test_assert((select status = 'closed' from rooms where id = :'room_id'), 'room closed durably');
select expect_error(format('select set_room_teacher_name(%L::uuid, %L)', :'room_id', '変更'), '42501');
select expect_error(format('select save_host_session(%L::uuid, 6, %L::jsonb, %L::jsonb)', :'room_id', :'lobby', '{"kind":"lobby"}'), 'P0002');
set local role anon;
select expect_error(format('select save_host_session(%L::uuid, 6, %L::jsonb, %L::jsonb)', :'room_id', :'lobby', '{"kind":"lobby"}'), '42501');
select expect_error(format('select read_host_session(%L::uuid)', :'room_id'), '42501');
select expect_error('select create_room()', '42501');
select expect_error(format('select set_room_teacher_name(%L::uuid, %L)', :'room_id', '別名'), '42501');
rollback;
