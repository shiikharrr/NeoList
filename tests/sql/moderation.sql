begin;
insert into auth.users(id,email)
select gen_random_uuid(), n from unnest(array['owner','mod','other','ordinary']) n;
insert into auth.sessions(id,user_id) select gen_random_uuid(),id from auth.users;
insert into public.account_access(user_id,role)
select id,case when email='owner' then 'admin' else 'moderator' end from auth.users where email<>'ordinary';
create function pg_temp.login(who text) returns uuid language plpgsql security definer as $$
declare actor uuid; sid uuid;
begin
 select u.id,s.id into strict actor,sid from auth.users u join auth.sessions s on s.user_id=u.id where u.email=who;
 perform set_config('request.jwt.claim.sub',actor::text,true);
 perform set_config('request.jwt.claim.sid',sid::text,true);
 return actor;
end $$;

insert into public.content values('neon-city','{"name":"Original"}');
insert into review_internal.contributions(kind,title,proposal,submitter_mask,content_id)
select 'correction',n,'Update year','ab1234','neon-city' from unnest(array['approve','reject','request_info','other']) n;
update review_internal.contributions set assigned_to=(select id from auth.users where email='other') where title='other';
select set_config('test.hidden',id::text,true) from review_internal.contributions where title='other';
set local role authenticated;
do $$
declare u uuid; m uuid; a uuid; target uuid; op text; r jsonb;
begin
 u:=pg_temp.login('ordinary');
 perform public.write_library('{"items":[{"contentId":"neon-city","addedAt":123,"status":"Watching","priority":"Later","tags":[],"notes":"Private"}],
 "content":{"neon-city":{"id":"neon-city","name":"Original"}},"playlists":[{"id":"p","name":"Weekend","pinned":true}],"memberships":[]}',0,'op-1');
 if public.moderation_allowed() or exists(select from review_internal.contributions) then raise exception 'user read'; end if;
 begin perform public.moderation_read(); raise exception 'user queue'; exception when insufficient_privilege then null; end;
 begin perform public.moderation_review(gen_random_uuid(),'approve',''); raise exception 'user review'; exception when insufficient_privilege then null; end;
 m:=pg_temp.login('mod');
 if public.console_allowed() or not public.moderation_allowed() then raise exception 'bad access'; end if;
 if exists(select from public.notes) or exists(select from public.library_items) or exists(select from public.playlists)
 or exists(select from public.account_access) or exists(select from public.admin_audit) then raise exception 'private rows'; end if;
 begin perform public.console_read('detail',subject=>u); raise exception 'private details'; exception when insufficient_privilege then null; end;
 foreach op in array array['suspend','unblock','request','delete','reset','role'] loop
  begin perform public.console_action(u,op,case when op='delete' then 'DELETE '||u else op end,'admin');
   raise exception 'admin operation %',op; exception when insufficient_privilege then null; end;
 end loop;
 begin update public.account_access set role='admin' where user_id=m; raise exception 'promoted'; exception when insufficient_privilege then null; end;
 begin update review_internal.contributions set status='approved'; raise exception 'direct write'; exception when insufficient_privilege then null; end;
 r:=public.moderation_read();
 if (r->>'pending')::int<>3 or r->'rows'->0->>'current_name' is distinct from 'Original' then raise exception 'queue %',r; end if;
 if public.moderation_review(current_setting('test.hidden')::uuid,'approve','') then raise exception 'other assignment'; end if;
 foreach op in array array['approve','reject','request_info'] loop
  select id into strict target from review_internal.contributions where title=op;
  if op<>'approve' then
    begin perform public.moderation_review(target,op,E' \t\n'); raise exception 'no reason'; exception when invalid_parameter_value then null; end;
  end if;
  if not public.moderation_review(target,op,' reason ') or public.moderation_review(target,op,'again') then raise exception 'decision'; end if;
  if not exists(select from review_internal.events where contribution_id=target and actor=m and action=op and reason='reason'
    and previous_status='pending' and occurred_at is not null and new_status=case op when 'approve' then 'approved' when 'reject' then 'rejected' else 'needs_info' end)
  then raise exception 'audit'; end if;
 end loop;
 if jsonb_array_length(public.moderation_read(true)->'rows')<>3 then raise exception 'history'; end if;
 begin delete from review_internal.events; raise exception 'audit mutable'; exception when insufficient_privilege then null; end;
 perform pg_temp.login('other');
 if exists(select from review_internal.events) or jsonb_array_length(public.moderation_read(true)->'rows')<>0 then raise exception 'history leaked'; end if;
 a:=pg_temp.login('owner');
 if not public.console_allowed() or (select count(*) from review_internal.events)<>3 or
 not public.moderation_review(current_setting('test.hidden')::uuid,'approve','') then raise exception 'admin'; end if;
 perform public.console_action(m,'role','role','user');
 perform pg_temp.login('mod');
 if public.moderation_allowed() or exists(select from review_internal.events) or exists(select from review_internal.contributions) then raise exception 'stale access'; end if;
 begin perform public.moderation_review(target,'approve',''); raise exception 'stale decision'; exception when insufficient_privilege then null; end;
end $$;
rollback;
