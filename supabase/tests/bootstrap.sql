-- Minimal Supabase interfaces for an isolated CI PostgreSQL database only.
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
create schema realtime;
create table realtime.messages (topic text);
alter table realtime.messages enable row level security;
create function realtime.topic() returns text language sql stable as $$
  select current_setting('realtime.topic', true);
$$;
grant usage on schema auth, realtime to anon, authenticated;
