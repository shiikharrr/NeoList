-- Disposable local PostgreSQL only
alter table auth.users add column email text, add column created_at timestamptz default now(),
 add column deleted_at timestamptz, add column last_sign_in_at timestamptz, add column email_confirmed_at timestamptz,
 add column raw_user_meta_data jsonb;
create table auth.sessions(id uuid primary key, user_id uuid references auth.users(id) on delete cascade, not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('session_id',current_setting('request.jwt.claim.sid',true))$$;
