-- Definitions only. Existing profile RLS restricts reads to the active owner.
alter table public.profiles add column smart_playlists jsonb not null default '[]'
 check (jsonb_typeof(smart_playlists)='array');

create or replace function public.read_library() returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not public.library_enabled() then raise insufficient_privilege; end if;
 return wahh_internal.read_library() || jsonb_build_object('smartPlaylists',
   coalesce((select smart_playlists from public.profiles where user_id=auth.uid()),'[]'::jsonb));
end $$;

create or replace function public.write_library(snapshot jsonb,expected_revision bigint,operation_id text)
returns bigint language plpgsql security definer set search_path='' as $$
declare owner_id uuid:=auth.uid(); rev bigint; p jsonb; r jsonb;
begin
 if not public.library_enabled() then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(hashtextextended(owner_id::text,0));
 select s.revision into rev from public.sync_operations s
 where s.user_id=owner_id and s.operation_id=write_library.operation_id;
 if found then return rev; end if;
 if expected_revision is null then raise invalid_parameter_value; end if;
 rev:=wahh_internal.write_library(snapshot,expected_revision,operation_id);
 -- Older clients omit the key. Only an explicit empty array clears saved rules.
 if snapshot ? 'smartPlaylists' then
  for p in select value from jsonb_array_elements(snapshot->'smartPlaylists') loop
   if jsonb_typeof(p->'name') is distinct from 'string' or trim(p->>'name')=''
    or jsonb_typeof(p->'id') is distinct from 'string' or trim(p->>'id')=''
    or jsonb_typeof(p->'pinned') is distinct from 'boolean'
    or jsonb_typeof(p->'region') is distinct from 'string' or p->>'region' !~ '^([A-Z]{2})?$'
    or coalesce(p->>'mode','') not in ('all','any')
    or jsonb_typeof(p->'rules') is distinct from 'array' or jsonb_array_length(p->'rules')=0
   then raise invalid_parameter_value; end if;
   for r in select value from jsonb_array_elements(p->'rules') loop
    if jsonb_typeof(r->'value') is distinct from 'string' or trim(r->>'value')=''
     or coalesce(r->>'field','') not in ('genre','mood','provider','offer','type','runtime','rating','release','priority','status','tag','added')
    then raise invalid_parameter_value; end if;
   end loop;
  end loop;
  update public.profiles set smart_playlists=snapshot->'smartPlaylists' where user_id=owner_id;
 end if;
 return rev;
end $$;
revoke all on function public.read_library(),public.write_library(jsonb,bigint,text) from public,anon;
grant execute on function public.read_library(),public.write_library(jsonb,bigint,text) to authenticated;
