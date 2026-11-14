-- Commit a host transition and its public view in one transaction. A CAS seq
-- prevents a stale host tab from overwriting a newer state. Exact retries after
-- a lost HTTP response return the already committed sequence.
create unique index room_results_round_once_idx
  on public.room_results (room_id, round_id) where round_id is not null;

create or replace function public.read_host_session(p_room_id uuid)
returns jsonb language sql stable security invoker set search_path = public, pg_temp
as $$
  select jsonb_build_object('host_state', s.host_state, 'seq', r.view_seq,
    'guest_view', r.guest_view, 'status', r.status)
  from rooms r left join room_snapshots s on s.room_id = r.id
  where r.id = p_room_id and r.host_id = (select auth.uid());
$$;

create or replace function public.save_host_session(
  p_room_id uuid, p_expected_seq integer, p_host_state jsonb, p_guest_view jsonb,
  p_round_id uuid default null, p_game smallint default null, p_result jsonb default null
)
returns integer language plpgsql security definer set search_path = public, pg_temp
as $$
declare r rooms; saved jsonb;
begin
  select * into r from rooms where id = p_room_id for update;
  if not found or r.host_id is distinct from auth.uid() then
    raise exception 'not the room host' using errcode = '42501';
  end if;
  if jsonb_typeof(p_host_state) is distinct from 'object'
    or jsonb_typeof(p_guest_view) is distinct from 'object'
    or p_expected_seq is null or p_expected_seq < 0 then
    raise exception 'invalid session state' using errcode = '22023';
  end if;
  select host_state into saved from room_snapshots where room_id = r.id;
  if r.view_seq = p_expected_seq + 1 and saved = p_host_state
    and r.guest_view = p_guest_view then
    return r.view_seq;
  end if;
  if r.status = 'closed' or r.expires_at <= now() then
    raise exception 'room is closed' using errcode = 'P0002';
  end if;
  if r.view_seq <> p_expected_seq then
    raise exception 'session changed; reload' using errcode = '40001';
  end if;
  if p_result is not null and (p_round_id is null or p_game is null) then
    raise exception 'invalid round result' using errcode = '22023';
  end if;
  insert into room_snapshots (room_id, host_state, updated_at)
    values (r.id, p_host_state, now())
    on conflict (room_id) do update set host_state = excluded.host_state, updated_at = excluded.updated_at;
  update rooms set guest_view = p_guest_view, view_seq = p_expected_seq + 1,
    status = case when p_host_state->>'stage' = 'ended' then 'closed'::room_status else status end
    where id = r.id;
  if p_result is not null then
    insert into room_results (room_id, round_id, game, result)
      values (r.id, p_round_id, p_game, p_result)
      on conflict (room_id, round_id) where round_id is not null do nothing;
  end if;
  return p_expected_seq + 1;
end;
$$;

revoke all on function public.read_host_session(uuid) from public, anon;
revoke all on function public.save_host_session(uuid,integer,jsonb,jsonb,uuid,smallint,jsonb) from public, anon;
grant execute on function public.read_host_session(uuid) to authenticated;
grant execute on function public.save_host_session(uuid,integer,jsonb,jsonb,uuid,smallint,jsonb) to authenticated;
