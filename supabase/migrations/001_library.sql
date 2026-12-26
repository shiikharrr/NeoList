-- Apply in the Supabase SQL editor as the project owner.
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0 check (revision >= 0)
);
create table public.content (
  id text primary key,
  metadata jsonb not null
);
create table public.library_items (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  content_id text not null references public.content(id),
  added_at bigint not null,
  status text not null check (status in ('Not Started','Watching','Completed','Paused','Dropped')),
  priority text not null check (priority in ('Must Watch','Watch Soon','Later','Someday','Archive')),
  position integer not null check (position >= 0),
  primary key (user_id, content_id)
);
create table public.playlists (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  id text not null,
  name text not null check (length(trim(name)) > 0),
  pinned boolean not null default false,
  position integer not null check (position >= 0),
  primary key (user_id, id)
);
create unique index playlist_names on public.playlists(user_id, lower(name));
create table public.playlist_items (
  user_id uuid not null,
  playlist_id text not null,
  content_id text not null,
  position integer not null check (position >= 0),
  primary key (user_id, playlist_id, content_id),
  foreign key (user_id, playlist_id) references public.playlists(user_id,id) on delete cascade,
  foreign key (user_id, content_id) references public.library_items(user_id,content_id) on delete cascade
);
create table public.tags (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  name_key text generated always as (lower(name)) stored,
  primary key (user_id, name_key)
);
create table public.library_item_tags (
  user_id uuid not null,
  content_id text not null,
  tag_key text not null,
  position integer not null check (position >= 0),
  primary key (user_id, content_id, tag_key),
  foreign key (user_id, content_id) references public.library_items(user_id,content_id) on delete cascade,
  foreign key (user_id, tag_key) references public.tags(user_id,name_key) on delete cascade
);
create table public.notes (
  user_id uuid not null,
  content_id text not null,
  body text not null,
  primary key (user_id, content_id),
  foreign key (user_id, content_id) references public.library_items(user_id,content_id) on delete cascade
);
create table public.user_preferences (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  country text not null check (country ~ '^[A-Z]{2}$'),
  providers jsonb not null default '[]'
);
create table public.sync_operations (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  operation_id text not null,
  revision bigint not null,
  primary key (user_id, operation_id)
);

alter table public.content enable row level security;
create policy content_read on public.content for select to authenticated using (true);
revoke all on public.content from anon, authenticated;
grant select on public.content to authenticated;
do $$
declare t text;
begin
  foreach t in array array['profiles','library_items','playlists','playlist_items','tags',
    'library_item_tags','notes','user_preferences','sync_operations'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy owner_only on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

-- The RPCs derive ownership from auth.uid(). Writes are serialized per owner,
-- revision checked and committed as one transaction.
create function public.read_library() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); result jsonb;
begin
  if u is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  select jsonb_build_object(
    'revision', coalesce((select revision from public.profiles where user_id=u),0),
    'metadata', coalesce((select jsonb_object_agg(c.id,c.metadata) from public.content c
      join public.library_items i on i.content_id=c.id where i.user_id=u and c.metadata->>'source'='tmdb'),'{}'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('contentId',i.content_id,'addedAt',i.added_at,
      'status',i.status,'priority',i.priority,'notes',coalesce((select n.body from public.notes n
      where n.user_id=u and n.content_id=i.content_id),''),
      'tags',coalesce((select jsonb_agg(t.name order by it.position) from public.library_item_tags it
      join public.tags t on t.user_id=it.user_id and t.name_key=it.tag_key
      where it.user_id=u and it.content_id=i.content_id),'[]'::jsonb)) order by i.position)
      from public.library_items i where i.user_id=u),'[]'::jsonb),
    'playlists', coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'pinned',pinned)
      order by position) from public.playlists where user_id=u),'[]'::jsonb),
    'memberships', coalesce((select jsonb_agg(jsonb_build_object('playlistId',playlist_id,'contentId',content_id)
      order by position) from public.playlist_items where user_id=u),'[]'::jsonb),
    'preferences', (select jsonb_build_object('country',country,'providers',providers)
      from public.user_preferences where user_id=u)
  ) into result;
  if result->'preferences' = 'null'::jsonb then result := result - 'preferences'; end if;
  return result;
end $$;

create function public.write_library(snapshot jsonb, expected_revision bigint, operation_id text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare u uuid := auth.uid(); rev bigint; prior bigint; item jsonb; list jsonb; member jsonb;
  tag text; tagpos integer; pos integer := 0; cid text; meta jsonb;
begin
  if u is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if operation_id is null or length(operation_id) > 200 or length(operation_id) = 0 then
    raise exception 'Invalid operation'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text, 0));
  select s.revision into prior from public.sync_operations s where s.user_id=u and s.operation_id=write_library.operation_id;
  if found then return prior; end if;
  insert into public.profiles(user_id) values(u) on conflict do nothing;
  select revision into rev from public.profiles where user_id=u for update;
  if rev <> expected_revision then raise exception 'Library revision conflict' using errcode='40001'; end if;
  if jsonb_typeof(snapshot->'items') <> 'array' or jsonb_typeof(snapshot->'playlists') <> 'array'
    or jsonb_typeof(snapshot->'memberships') <> 'array' then raise exception 'Invalid snapshot'; end if;
  delete from public.playlists where user_id=u;
  delete from public.library_items where user_id=u;
  delete from public.tags where user_id=u;
  delete from public.user_preferences where user_id=u;
  for item in select value from jsonb_array_elements(snapshot->'items') loop
    cid := item->>'contentId'; meta := snapshot->'content'->cid;
    if meta is null or meta->>'id' is distinct from cid or cid is null then raise exception 'Missing content'; end if;
    if cid ~ '^tmdb:(movie|tv):[1-9][0-9]{0,9}$' then
      if meta->>'source' is distinct from 'tmdb'
        or cid is distinct from ('tmdb:' || (meta->>'mediaType') || ':' || (meta->>'externalId'))
        or (meta->>'posterUrl' is not null and meta->>'posterUrl' !~ '^https://image[.]tmdb[.]org/t/p/w500/[A-Za-z0-9._-]+$')
        then raise exception 'Invalid metadata'; end if;
    elsif cid not in ('orbit-fall','paper-moon','after-midnight','first-rain','blue-below',
      'crimson-tide','pines','neon-city','summit') then
      raise exception 'Unknown content';
    end if;
    insert into public.content(id,metadata) values(cid,meta) on conflict do nothing;
    insert into public.library_items values(u,cid,(item->>'addedAt')::bigint,item->>'status',item->>'priority',pos);
    pos := pos+1;
    insert into public.notes values(u,cid,coalesce(item->>'notes',''));
    tagpos := 0;
    for tag in select value from jsonb_array_elements_text(coalesce(item->'tags','[]'::jsonb)) loop
      insert into public.tags(user_id,name) values(u,trim(tag)) on conflict do nothing;
      insert into public.library_item_tags values(u,cid,lower(trim(tag)),tagpos) on conflict do nothing;
      tagpos := tagpos+1;
    end loop;
  end loop;
  pos := 0;
  for list in select value from jsonb_array_elements(snapshot->'playlists') loop
    insert into public.playlists values(u,list->>'id',list->>'name',coalesce((list->>'pinned')::boolean,false),pos);
    pos := pos+1;
  end loop;
  pos := 0;
  for member in select value from jsonb_array_elements(snapshot->'memberships') loop
    insert into public.playlist_items values(u,member->>'playlistId',member->>'contentId',pos) on conflict do nothing;
    pos := pos+1;
  end loop;
  if snapshot->'preferences' is not null and snapshot->'preferences' <> 'null'::jsonb then
    insert into public.user_preferences values(u,snapshot->'preferences'->>'country',snapshot->'preferences'->'providers');
  end if;
  update public.profiles set revision=rev+1 where user_id=u;
  insert into public.sync_operations values(u,operation_id,rev+1);
  return rev+1;
end $$;
revoke all on function public.read_library() from public, anon;
revoke all on function public.write_library(jsonb,bigint,text) from public, anon;
grant execute on function public.read_library() to authenticated;
grant execute on function public.write_library(jsonb,bigint,text) to authenticated;
