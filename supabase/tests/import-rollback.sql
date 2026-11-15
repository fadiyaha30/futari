do $$
begin
 if (select count(*) from vocab) <> 1 or (select count(*) from grammar) <> 1
   or (select meaning_en from vocab where reading='しけんようご') <> 'existing gloss' then
   raise exception 'failed grammar write did not roll back vocabulary changes';
 end if;
end;
$$;
alter table grammar drop constraint futari_fixture_reject;
