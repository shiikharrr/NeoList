-- Intake is trusted. Store only a pseudonym, never an email or account profile.
create schema review_internal;
revoke all on schema review_internal from public, anon, authenticated;
grant usage on schema review_internal to authenticated;

create table review_internal.contributions (
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('title','correction')),
 submitted_at timestamptz not null default now(),
 submitter_mask text not null check(submitter_mask ~ '^[a-zA-Z0-9]{6,12}$'),
 title text not null,
 content_id text references public.content(id),
 proposal text not null check(length(trim(proposal)) between 1 and 8000),
 evidence text,
 status text not null default 'pending' check(status in ('pending','approved','rejected','needs_info')),
 assigned_to uuid references auth.users(id) on delete set null,
 check(kind='title' or content_id is not null)
);
create index review_queue on review_internal.contributions(status,submitted_at,id);
create index review_assignee on review_internal.contributions(assigned_to);
create index review_content on review_internal.contributions(content_id);
create table review_internal.events (
 id bigint generated always as identity primary key,
 contribution_id uuid not null references review_internal.contributions(id),
 actor uuid not null, action text not null, reason text,
 previous_status text not null, new_status text not null,
 occurred_at timestamptz not null default now()
);
create index review_history on review_internal.events(contribution_id,id);
alter table review_internal.contributions enable row level security;
alter table review_internal.events enable row level security;
revoke all on review_internal.contributions, review_internal.events from public, anon, authenticated;
grant select on review_internal.contributions, review_internal.events to authenticated;

create function review_internal.allowed() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select from public.account_access a join auth.sessions s on s.user_id=a.user_id
   where a.user_id=auth.uid() and a.role in ('admin','moderator') and not a.suspended
   and s.id::text=auth.jwt()->>'session_id' and (s.not_after is null or s.not_after>now()))
$$;
create function public.moderation_allowed() returns boolean language sql stable security invoker set search_path=''
 as $$ select review_internal.allowed() $$;

create policy review_queue on review_internal.contributions for select to authenticated using (
 (select public.console_allowed()) or ((select review_internal.allowed()) and
 (assigned_to=(select auth.uid()) or (assigned_to is null and status='pending')))
);
create policy review_history on review_internal.events for select to authenticated using (
 (select public.console_allowed()) or exists(select from review_internal.contributions c
 where c.id=contribution_id and c.assigned_to=(select auth.uid()))
);

create function public.moderation_read(history boolean default false, page_no int default 1)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb;
begin
 if not review_internal.allowed() then raise insufficient_privilege; end if;
 if page_no is null or page_no not between 1 and 100000 then raise invalid_parameter_value; end if;
 select jsonb_build_object('pending',(select count(*) from review_internal.contributions where status='pending'),
  'rows',coalesce(jsonb_agg(r),'[]')) into result from (
   select c.id,c.kind,c.submitted_at,c.submitter_mask,c.title,c.proposal,c.evidence,c.status,c.content_id,
    m.metadata->>'name' as current_name, m.metadata->>'overview' as description,
    coalesce((select jsonb_agg(jsonb_build_object('action',e.action,'reason',e.reason,
      'previous',e.previous_status,'status',e.new_status,'date',e.occurred_at,
      'actor',case when public.console_allowed() then e.actor end) order by e.id)
      from review_internal.events e where e.contribution_id=c.id),'[]') as events
   from review_internal.contributions c left join public.content m on m.id=c.content_id
   where (c.status<>'pending')=history
   order by c.submitted_at,c.id limit 11 offset (page_no-1)*10
  ) r;
 return result;
end $$;

-- Lock against console role changes and competing reviewers. No direct write grants.
create function review_internal.decide(contribution uuid, decision text, explanation text)
returns boolean language plpgsql security definer set search_path='' as $$
declare item review_internal.contributions; next_status text; why text;
begin
 if not review_internal.allowed() then raise insufficient_privilege; end if;
 perform pg_advisory_xact_lock(70072143);
 if not review_internal.allowed() then raise insufficient_privilege; end if;
 why:=nullif(regexp_replace(explanation,'^[[:space:]]+|[[:space:]]+$','','g'),'');
 next_status:=case decision when 'approve' then 'approved' when 'reject' then 'rejected'
   when 'request_info' then 'needs_info' end;
 if next_status is null or length(explanation)>1000 or (decision<>'approve' and why is null)
 then raise invalid_parameter_value; end if;
 select * into item from review_internal.contributions where id=contribution for update;
 if not found or item.status<>'pending' or
    (item.assigned_to is not null and item.assigned_to<>auth.uid() and not public.console_allowed())
 then return false; end if;
 update review_internal.contributions set status=next_status,assigned_to=auth.uid() where id=item.id;
 insert into review_internal.events(contribution_id,actor,action,reason,previous_status,new_status)
 values(item.id,auth.uid(),decision,why,item.status,next_status);
 return true;
end $$;
create function public.moderation_review(contribution uuid, decision text, explanation text)
returns boolean language sql security invoker set search_path='' as $$
 select review_internal.decide(contribution, decision, explanation)
$$;
revoke all on function review_internal.allowed(),review_internal.decide(uuid,text,text),
 public.moderation_allowed(),public.moderation_read(boolean,int),public.moderation_review(uuid,text,text)
 from public,anon,authenticated;
grant execute on function review_internal.allowed(),review_internal.decide(uuid,text,text),
 public.moderation_allowed(),public.moderation_read(boolean,int),public.moderation_review(uuid,text,text)
 to authenticated;
