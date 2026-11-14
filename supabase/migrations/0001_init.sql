-- Futari · initial schema
-- Content (vocab, grammar, rounds), rooms, host snapshots, results,
-- room RPCs, and authorization for private Realtime channels.

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────
-- Content
-- ─────────────────────────────────────────────────────────────

create table public.vocab (
  id             uuid primary key default gen_random_uuid(),
  word           text not null,              -- 節約する
  reading        text not null,              -- せつやくする
  meaning_en     text not null,              -- to save, to economize
  part_of_speech text,
  jlpt_level     smallint not null default 3,
  created_at     timestamptz not null default now(),
  unique (word, reading)
);

create table public.grammar (
  id          uuid primary key default gen_random_uuid(),
  pattern     text not null unique,          -- 〜ことにする
  meaning_en  text not null,                 -- to decide to ~
  formation   text,                          -- V-dict + ことにする
  jlpt_level  smallint not null default 3,
  created_at  timestamptz not null default now()
);

create type public.round_status as enum ('draft', 'approved', 'rejected');

-- One row per playable round. payload shape depends on game and is
-- validated in TypeScript (src/lib/game/content.ts) before insert.
create table public.rounds (
  id           uuid primary key default gen_random_uuid(),
  game         smallint not null check (game in (1, 2, 3)),
  status       public.round_status not null default 'draft',
  payload      jsonb not null,
  vocab_ids    uuid[] not null default '{}',
  grammar_ids  uuid[] not null default '{}',
  generated_by text,                         -- e.g. model name, or 'manual'
  review_note  text,
  created_at   timestamptz not null default now(),
  reviewed_at  timestamptz
);
create index rounds_game_status_idx on public.rounds (game, status);

-- ─────────────────────────────────────────────────────────────
-- Rooms
-- ─────────────────────────────────────────────────────────────

create type public.room_status as enum ('open', 'active', 'closed');

-- Readable by both members. guest_view is the last screen Seito was
-- shown, so Seito can rejoin even while Sensei's phone is offline.
-- It never contains answers (see toGuestView in host.ts).
create table public.rooms (
  id          uuid primary key default gen_random_uuid(),
  pin         char(4) not null,
  host_id     uuid not null references auth.users (id) on delete cascade,
  guest_id    uuid references auth.users (id) on delete set null,
  status      public.room_status not null default 'open',
  guest_view  jsonb not null default '{"kind":"lobby"}',
  view_seq    integer not null default 0,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '12 hours'
);
-- A PIN is unique only among rooms that are still open or active.
create unique index rooms_live_pin_idx on public.rooms (pin) where status <> 'closed';

-- Sensei-only: full host state including answer keys, for rejoin.
create table public.room_snapshots (
  room_id     uuid primary key references public.rooms (id) on delete cascade,
  host_state  jsonb not null,
  updated_at  timestamptz not null default now()
);

-- What happened each round; feeds the end-of-session recap.
create table public.room_results (
  id          bigint generated always as identity primary key,
  room_id     uuid not null references public.rooms (id) on delete cascade,
  round_id    uuid references public.rounds (id) on delete set null,
  game        smallint not null check (game in (1, 2, 3)),
  result      jsonb not null,
  created_at  timestamptz not null default now()
);
create index room_results_room_idx on public.room_results (room_id);

-- ─────────────────────────────────────────────────────────────
-- Row-level security
-- Anonymous sign-ins use the "authenticated" role.
-- Content is written with the service role (import + generation
-- scripts), which bypasses RLS, so no write policies are needed.
-- ─────────────────────────────────────────────────────────────

alter table public.vocab          enable row level security;
alter table public.grammar        enable row level security;
alter table public.rounds         enable row level security;
alter table public.rooms          enable row level security;
alter table public.room_snapshots enable row level security;
alter table public.room_results   enable row level security;

create policy "read vocab" on public.vocab
  for select to authenticated using (true);

create policy "read grammar" on public.grammar
  for select to authenticated using (true);

-- Rounds hold answer keys: only someone currently hosting a room can read them.
create policy "hosts read approved rounds" on public.rounds
  for select to authenticated
  using (
    status = 'approved'
    and exists (
      select 1 from public.rooms r
      where r.host_id = (select auth.uid()) and r.status <> 'closed'
    )
  );

create policy "members read room" on public.rooms
  for select to authenticated
  using ((select auth.uid()) in (host_id, guest_id));

create policy "host updates room" on public.rooms
  for update to authenticated
  using ((select auth.uid()) = host_id)
  with check ((select auth.uid()) = host_id);

create policy "host owns snapshot" on public.room_snapshots
  for all to authenticated
  using (exists (
    select 1 from public.rooms r
    where r.id = room_id and r.host_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.rooms r
    where r.id = room_id and r.host_id = (select auth.uid())
  ));

create policy "members read results" on public.room_results
  for select to authenticated
  using (exists (
    select 1 from public.rooms r
    where r.id = room_id and (select auth.uid()) in (r.host_id, r.guest_id)
  ));

create policy "host writes results" on public.room_results
  for insert to authenticated
  with check (exists (
    select 1 from public.rooms r
    where r.id = room_id and r.host_id = (select auth.uid())
  ));

-- ─────────────────────────────────────────────────────────────
-- Room RPCs (rooms are only created and joined through these)
-- ─────────────────────────────────────────────────────────────

create or replace function public.create_room()
returns table (out_room_id uuid, out_pin char(4))
language plpgsql
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  new_pin char(4);
  new_id  uuid;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;

  -- Free PINs held by expired rooms, and close this host's older rooms.
  update rooms set status = 'closed'
   where status <> 'closed' and (expires_at < now() or host_id = uid);

  for attempt in 1..20 loop
    new_pin := lpad(floor(random() * 10000)::int::text, 4, '0');
    begin
      insert into rooms (pin, host_id) values (new_pin, uid)
      returning id into new_id;
      out_room_id := new_id;
      out_pin := new_pin;
      return next;
      return;
    exception when unique_violation then
      -- PIN in use; try another
    end;
  end loop;

  raise exception 'no free PIN, try again';
end;
$$;

-- Returns the room id. The same guest may call it again to rejoin.
create or replace function public.join_room(p_pin text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  r   rooms;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;

  select * into r from rooms
   where pin = p_pin and status <> 'closed' and expires_at > now()
   for update;

  if not found then
    raise exception 'PIN not found' using errcode = 'P0002';
  end if;
  if r.host_id = uid then
    raise exception 'cannot join your own room';
  end if;
  if r.guest_id is not null and r.guest_id <> uid then
    raise exception 'room is full';
  end if;

  update rooms set guest_id = uid, status = 'active' where id = r.id;
  return r.id;
end;
$$;

revoke all on function public.create_room()     from public, anon;
revoke all on function public.join_room(text)    from public, anon;
grant execute on function public.create_room()   to authenticated;
grant execute on function public.join_room(text) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- Private Realtime channels: topic "room:<room id>",
-- usable only by that room's host and guest.
-- Client: supabase.channel(`room:${id}`, { config: { private: true } })
-- ─────────────────────────────────────────────────────────────

create policy "room members receive" on realtime.messages
  for select to authenticated
  using (exists (
    select 1 from public.rooms r
    where realtime.topic() = 'room:' || r.id::text
      and (select auth.uid()) in (r.host_id, r.guest_id)
  ));

create policy "room members send" on realtime.messages
  for insert to authenticated
  with check (exists (
    select 1 from public.rooms r
    where realtime.topic() = 'room:' || r.id::text
      and (select auth.uid()) in (r.host_id, r.guest_id)
  ));
