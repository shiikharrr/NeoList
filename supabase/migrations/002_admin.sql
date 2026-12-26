-- No automatic promotion. The project owner explicitly bootstraps the first admin.
create table public.account_access (
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null default 'user' check(role in ('user','moderator','admin')),
 suspended boolean not null default false,
 deletion_requested_at timestamptz
);
-- Deliberately retain actor and target identifiers after deletion.
create table public.admin_audit (
 id bigint generated always as identity primary key,
 actor uuid not null, target uuid not null, action text not null,
 success boolean not null, detail text, occurred_at timestamptz not null default now()
);
create index audit_recent on public.admin_audit(occurred_at desc,id desc);
create index audit_actor on public.admin_audit(actor,occurred_at desc);
create index audit_target on public.admin_audit(target,action,occurred_at desc);
alter table public.account_access enable row level security;
alter table public.admin_audit enable row level security;
revoke all on public.account_access, public.admin_audit from public, anon, authenticated;

create function public.library_enabled() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from auth.users u left join public.account_access a on a.user_id=u.id
   where u.id=auth.uid() and not coalesce(a.suspended,false) and u.deleted_at is null)
$$;
create function public.console_allowed() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from public.account_access a join auth.sessions s on s.user_id=a.user_id
   where a.user_id=auth.uid() and a.role='admin' and not a.suspended
   and s.id::text=auth.jwt()->>'session_id' and (s.not_after is null or s.not_after>now()))
$$;
revoke all on function public.library_enabled(),public.console_allowed() from public,anon;
grant execute on function public.library_enabled(),public.console_allowed() to authenticated;
create policy admin_read on public.admin_audit for select to authenticated using ((select public.console_allowed()));
create policy admin_read on public.account_access for select to authenticated using ((select public.console_allowed()));
grant select on public.admin_audit,public.account_access to authenticated;
do $$ declare t text; begin
 foreach t in array array['profiles','content','library_items','playlists','playlist_items','tags','library_item_tags','notes','user_preferences','sync_operations'] loop
  execute format('create policy active_account on public.%I as restrictive for all to authenticated using ((select public.library_enabled())) with check ((select public.library_enabled()))',t);
 end loop;
end $$;
-- Existing security-definer RPCs bypass RLS. Only checked wrappers remain callable.
create schema wahh_internal;
revoke all on schema wahh_internal from public,anon,authenticated;
alter function public.read_library() set schema wahh_internal;
alter function public.write_library(jsonb,bigint,text) set schema wahh_internal;
revoke all on function wahh_internal.read_library(),wahh_internal.write_library(jsonb,bigint,text) from public,anon,authenticated;
create function public.read_library() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not public.library_enabled() then raise insufficient_privilege; end if;
 return wahh_internal.read_library();
end $$;
create function public.write_library(snapshot jsonb,expected_revision bigint,operation_id text) returns bigint
language plpgsql security definer set search_path='' as $$
begin
 if not public.library_enabled() then raise insufficient_privilege; end if;
 return wahh_internal.write_library(snapshot,expected_revision,operation_id);
end $$;
revoke all on function public.read_library(),public.write_library(jsonb,bigint,text) from public,anon;
grant execute on function public.read_library(),public.write_library(jsonb,bigint,text) to authenticated;

create function public.console_read(section text, page_no int default 1, term text default '', ordering text default 'newest', days int default 7, subject uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; offset_n int;
begin
 if not public.console_allowed() then raise insufficient_privilege; end if;
 if page_no is null or page_no not between 1 and 100000 or length(term)>150 or days not in (1,7,30,90) then raise invalid_parameter_value; end if;
 offset_n := (page_no-1)*20;
 if section='overview' then
  select jsonb_build_object('registered',count(*),'recent',count(*) filter(where created_at>=now()-make_interval(days=>days)),
   'titles',(select count(*) from public.library_items),'playlists',(select count(*) from public.playlists),
   'suspended',(select count(*) from public.account_access where suspended)) into result from auth.users where deleted_at is null;
 elsif section='audit' then
  select jsonb_build_object('events',coalesce(jsonb_agg(e),'[]')) into result from
   (select actor,target,action,success,detail,occurred_at from public.admin_audit order by occurred_at desc,id desc limit 21 offset offset_n) e;
 elsif section in ('users','detail') then
  with candidates as materialized (
   select u.id,u.email,u.created_at,u.last_sign_in_at,u.email_confirmed_at,
    coalesce(u.raw_user_meta_data->>'display_name',u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name') as display_name,
    coalesce(a.role,'user') as role,coalesce(a.suspended,false) as suspended,a.deletion_requested_at
   from auth.users u left join public.account_access a on u.id=a.user_id
   where u.deleted_at is null and ((section='detail' and u.id=subject) or
    (section='users' and (term='' or strpos(lower(concat_ws(' ',u.email,u.id,u.raw_user_meta_data->>'display_name',u.raw_user_meta_data->>'full_name',u.raw_user_meta_data->>'name')),lower(term))>0)))
   order by case when ordering='signin' then u.last_sign_in_at end desc nulls last,
    case when ordering='oldest' then u.created_at end asc,u.created_at desc,u.id
   limit 21 offset offset_n)
  select jsonb_build_object('users',coalesce(jsonb_agg(to_jsonb(c)||jsonb_build_object(
   'titles',(select count(*) from public.library_items where user_id=c.id),
   'playlists',(select count(*) from public.playlists where user_id=c.id))),'[]')) into result from candidates c;
  if section='detail' and jsonb_array_length(result->'users')=1 then
   result := result || jsonb_build_object(
    'preferences',(select jsonb_build_object('country',country,'providers',providers) from public.user_preferences where user_id=subject),
    'lists',coalesce((select jsonb_agg(jsonb_build_object('name',p.name,'pinned',p.pinned,'size',
     (select count(*) from public.playlist_items where user_id=subject and playlist_id=p.id)) order by p.position)
     from public.playlists p where p.user_id=subject),'[]'::jsonb),
    'items',coalesce((select jsonb_agg(jsonb_build_object('name',c.metadata->>'name','status',i.status,'priority',i.priority,
      'tags',coalesce((select jsonb_agg(t.name order by x.position) from public.library_item_tags x join public.tags t
       on t.user_id=x.user_id and t.name_key=x.tag_key where x.user_id=subject and x.content_id=i.content_id),'[]'::jsonb))
       order by i.position) from public.library_items i join public.content c on c.id=i.content_id where i.user_id=subject),'[]'::jsonb));
  end if;
 else raise invalid_parameter_value;
 end if;
 return result;
end $$;

create function public.console_action(subject uuid,operation text,confirmation text,new_role text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor_id uuid:=auth.uid(); address text; requested timestamptz; ok boolean:=false; info text; previous_role text;
begin
 if not public.console_allowed() then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(70072143);
 if not public.console_allowed() then raise insufficient_privilege; end if;
 if subject is null or operation is null or operation not in ('suspend','unblock','role','reset','request','delete','reset_failed') then raise invalid_parameter_value; end if;
 if (select count(*) from public.admin_audit where actor=actor_id and occurred_at>now()-interval '1 minute')>=20 then
  return jsonb_build_object('ok',false,'limited',true);
 end if;
 begin
  if confirmation is distinct from (case when operation='delete' then 'DELETE '||subject::text else operation end) then raise invalid_parameter_value; end if;
  if actor_id=subject and operation not in ('reset','reset_failed') then raise insufficient_privilege; end if;
  select email into strict address from auth.users where id=subject and deleted_at is null for update;
  insert into public.account_access(user_id) values(subject) on conflict do nothing;
  select deletion_requested_at,role into requested,previous_role from public.account_access where user_id=subject for update;
  case operation
   when 'role' then
    update public.account_access set role=new_role where user_id=subject;
    info:=previous_role||' → '||new_role;
   when 'suspend','unblock' then update public.account_access set suspended=(operation='suspend') where user_id=subject;
   when 'request' then update public.account_access set deletion_requested_at=now() where user_id=subject;
   when 'delete' then
    if requested is null then raise insufficient_privilege; end if;
    delete from auth.users where id=subject;
   when 'reset' then
    if address is null or exists(select from public.admin_audit where target=subject and action='reset' and success and occurred_at>now()-interval '1 minute') then raise invalid_parameter_value; end if;
   when 'reset_failed' then info:='Recovery provider failed';
  end case;
  ok:=operation<>'reset_failed';
 exception when others then info:='Rejected or failed';
 end;
 insert into public.admin_audit(actor,target,action,success,detail) values(actor_id,subject,operation,ok,info);
 return jsonb_build_object('ok',ok,'email',case when operation='reset' and ok then address end);
end $$;
revoke all on function public.console_read(text,int,text,text,int,uuid),public.console_action(uuid,text,text,text) from public,anon;
grant execute on function public.console_read(text,int,text,text,int,uuid),public.console_action(uuid,text,text,text) to authenticated;
