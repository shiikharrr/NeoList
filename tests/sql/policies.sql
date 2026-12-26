-- Run after bootstrap.sql and 001_library.sql in a disposable local database.
begin;
insert into auth.users(id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',true);
do $$
declare s jsonb := '{"items":[{"contentId":"neon-city","addedAt":123,"status":"Watching","priority":"Later","tags":["Friends"],"notes":"Private"}],
  "content":{"neon-city":{"id":"neon-city","name":"Neon City"}},"playlists":[{"id":"p","name":"Weekend","pinned":true}],
  "memberships":[{"playlistId":"p","contentId":"neon-city"}]}'::jsonb;
begin
  if public.write_library(s,0,'op-1') <> 1 then raise exception 'write failed'; end if;
  if public.write_library(s,0,'op-1') <> 1 then raise exception 'retry not idempotent'; end if;
  if public.read_library()->'items'->0->>'notes' <> 'Private' then raise exception 'read failed'; end if;
  begin
    perform public.write_library(s,0,'op-2');
    raise exception 'stale write accepted';
  exception when serialization_failure then null; end;
  begin
    delete from public.library_items;
    raise exception 'direct write accepted';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',true);
do $$ begin
  if exists(select 1 from public.library_items) or exists(select 1 from public.notes)
    or exists(select 1 from public.playlists) or exists(select 1 from public.tags)
    or exists(select 1 from public.playlist_items) then raise exception 'cross-user read'; end if;
  if jsonb_array_length(public.read_library()->'items') <> 0 then raise exception 'RPC cross-user read'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
  begin
    perform public.read_library();
    raise exception 'anonymous RPC accepted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
