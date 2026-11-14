-- Run after migrations/0001_init.sql in the Supabase SQL editor.
-- Expected: six rows, each with row_level_security = true.
select tablename, rowsecurity as row_level_security
from pg_tables
where schemaname = 'public'
  and tablename in (
    'vocab', 'grammar', 'rounds', 'rooms', 'room_snapshots', 'room_results'
  )
order by tablename;

-- Expected: create_room() and join_room(text), both security_definer = true.
select
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer,
  has_function_privilege('authenticated', p.oid, 'execute') as authenticated_can_execute,
  has_function_privilege('anon', p.oid, 'execute') as anon_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('create_room', 'join_room');

-- Expected: the two private-room membership policies from the migration.
select policyname, cmd, roles
from pg_policies
where schemaname = 'realtime' and tablename = 'messages'
  and policyname in ('room members receive', 'room members send')
order by policyname;
