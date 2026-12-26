begin;
insert into auth.users(id) values ('11111111-1111-1111-1111-111111111111'),('22222222-2222-2222-2222-222222222222');
set local role authenticated;
do $$
declare s jsonb:='{"items":[],"playlists":[{"id":"one","name":"Manual"}],"memberships":[],
 "smartPlaylists":[{"id":"smart","name":"New","pinned":true,"region":"IN","mode":"all","rules":[{"field":"rating","value":"8"}]}]}';
begin
 perform set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',true);
 perform public.write_library(s,0,'create');
 perform public.write_library(s-'smartPlaylists',1,'legacy');
 if public.read_library()->'smartPlaylists' is distinct from s->'smartPlaylists' then raise exception 'lost rules'; end if;
 perform public.write_library(s||'{"smartPlaylists":[]}',2,'clear');
 perform public.write_library(s,0,'create');
 if public.read_library()->'smartPlaylists' is distinct from '[]'::jsonb or public.read_library()->'playlists'->0->>'name' is distinct from 'Manual' then raise exception 'retry'; end if;
 begin perform public.write_library(s||'{"smartPlaylists":[{}]}',3,'invalid'); raise exception 'invalid accepted';
 exception when invalid_parameter_value then null; end;
 perform public.write_library(s,3,'restore');
 perform set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',true);
 if exists(select smart_playlists from public.profiles) or public.read_library()->'smartPlaylists' is distinct from '[]'::jsonb then raise exception 'leak'; end if;
 begin update public.profiles set smart_playlists='[]'; raise exception 'direct update'; exception when insufficient_privilege then null; end;
end $$;
rollback;
