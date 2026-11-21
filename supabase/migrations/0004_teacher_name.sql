-- Optional display name on existing rooms; only room members can read it.
begin;
alter table public.rooms add column teacher_name text
  check (teacher_name is null or (char_length(teacher_name) between 1 and 32 and teacher_name !~ '[[:cntrl:]]'));

create function public.set_room_teacher_name(p_room_id uuid, p_name text)
returns text language plpgsql security definer set search_path = public, pg_temp
as $$
declare normalized text;
begin
  normalized := regexp_replace(p_name, '^[[:space:]　]+|[[:space:]　]+$', '', 'g');
  normalized := regexp_replace(normalized, '(先生[[:space:]　]*)+$', '');
  normalized := regexp_replace(normalized, '^[[:space:]　]+|[[:space:]　]+$', '', 'g');
  if normalized is null or char_length(normalized) not between 1 and 32 or normalized ~ '[[:cntrl:]]' then
    raise exception 'invalid teacher name' using errcode = '22023';
  end if;
  update rooms set teacher_name = normalized
    where id = p_room_id and host_id = auth.uid() and status <> 'closed' and expires_at > now();
  if not found then raise exception 'not an active room host' using errcode = '42501'; end if;
  return normalized;
end;
$$;
revoke all on function public.set_room_teacher_name(uuid,text) from public, anon;
grant execute on function public.set_room_teacher_name(uuid,text) to authenticated;
commit;
