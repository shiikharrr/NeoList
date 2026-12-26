begin;
insert into auth.users(id,email,raw_user_meta_data)
select gen_random_uuid(), 'test'||n||'@example.invalid',jsonb_build_object('display_name','Test '||n) from generate_series(1,23) n;
insert into auth.sessions(id,user_id) select gen_random_uuid(),id from auth.users;
insert into public.account_access(user_id,role) select id,case email when 'test1@example.invalid' then 'admin' else 'moderator' end
from auth.users where email in ('test1@example.invalid','test2@example.invalid');
select set_config('test.admin',id::text,true),set_config('test.sid',(select id::text from auth.sessions where user_id=u.id),true) from auth.users u where email='test1@example.invalid';
select set_config('test.target',id::text,true) from auth.users where email='test3@example.invalid';
select set_config('test.mod',id::text,true) from auth.users where email='test2@example.invalid';
set local role authenticated;
do $$
declare a uuid:=current_setting('test.admin'); b uuid:=current_setting('test.target'); m uuid:=current_setting('test.mod'); r jsonb;
begin
 foreach a in array array[b,m] loop
  perform set_config('request.jwt.claim.sub',a::text,true);
  if public.console_allowed() then raise exception 'unexpected role'; end if;
  begin perform public.console_read('users'); raise exception 'access'; exception when insufficient_privilege then null; end;
  begin perform public.console_action(a,'role','role','admin'); raise exception 'promotion'; exception when insufficient_privilege then null; end;
  begin update public.account_access set role='admin'; raise exception 'direct role'; exception when insufficient_privilege then null; end;
 end loop;
 a:=current_setting('test.admin');
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform set_config('request.jwt.claim.sid',current_setting('test.sid'),true);
 if not public.console_allowed() then raise exception 'admin denied'; end if;
 if jsonb_array_length(public.console_read('users',2)->'users')<>3 then raise exception 'page'; end if;
 if jsonb_array_length(public.console_read('users',1,'Test 23')->'users')<>1 then raise exception 'search'; end if;
 if public.console_read('detail',subject=>b)::text like '%notes%' then raise exception 'private notes'; end if;
 if (public.console_action(a,'role','role','user')->>'ok')::boolean then raise exception 'self demotion'; end if;
 if not (public.console_action(b,'suspend','suspend')->>'ok')::boolean then raise exception 'suspend'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 begin perform public.read_library(); raise exception 'read'; exception when insufficient_privilege then null; end;
 begin perform public.write_library('{}',0,'test'); raise exception 'write'; exception when insufficient_privilege then null; end;
 begin perform wahh_internal.read_library(); raise exception 'bypass'; exception when insufficient_privilege then null; end;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.console_action(b,'unblock','unblock');
 perform public.console_action(b,'role','role','moderator');
 if (public.console_read('detail',subject=>b)->'users'->0->>'role') is distinct from 'moderator' then raise exception 'role'; end if;
 if (public.console_action(b,'delete','DELETE '||b)->>'ok')::boolean then raise exception 'missing request'; end if;
 perform public.console_action(b,'request','request');
 if (public.console_action(b,'delete','wrong')->>'ok')::boolean then raise exception 'confirmation'; end if;
 if not (public.console_action(b,'delete','DELETE '||b)->>'ok')::boolean then raise exception 'delete'; end if;
 if (select count(*) from public.admin_audit where success)<>5 or (select count(*) from public.admin_audit where not success)<>3 then raise exception 'audit'; end if;
 begin delete from public.admin_audit; raise exception 'audit mutation'; exception when insufficient_privilege then null; end;
end $$;
rollback;
