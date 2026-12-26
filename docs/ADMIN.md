# WAHHList administration

Apply `supabase/migrations/002_admin.sql` after `001_library.sql` once per project, as the project owner. The migration moves the original library functions into a private schema. Existing application calls keep using the public names. Test the migration on a disposable database first.

## First administrator

Only the project owner should bootstrap access. Verify the intended account's email and UUID in Supabase Auth. Run the following in the SQL editor after replacing the placeholder with the verified UUID. Never grant access based on signup order or editable user metadata. The connected development project already has its initial administrator.

```sql
do $$
declare candidate uuid := 'REPLACE_WITH_VERIFIED_UUID';
begin
  perform pg_advisory_xact_lock(70072143);
  if exists(select from public.account_access where role='admin')
    or not exists(select from auth.users where id=candidate and email_confirmed_at is not null and deleted_at is null)
  then raise exception 'Check administrator setup'; end if;
  insert into public.account_access(user_id,role) values(candidate,'admin');
  insert into public.admin_audit(actor,target,action,success,detail)
   values(candidate,candidate,'bootstrap',true,'Project owner approved first administrator');
end $$;
```

For this initial event the actor and target identify the designated administrator. The database owner performs the grant. All subsequent console events derive the actor from the authenticated session.

## Access and privacy

Open Profile and select Admin console. The app defaults to user. Moderators can also open Moderation from Profile. Only active admins with a matching Supabase session can view the console. Profile establishes a short-lived HttpOnly, SameSite Strict cookie scoped to /admin. Reopen Profile after ten minutes to renew access. Production requires HTTPS and a trusted proxy preserving the external host and protocol. Writes require a same-origin JSON POST with the signed-in user's bearer token. The database rechecks the role and session, including for direct calls.

RLS protects account_access and admin_audit. Clients have no direct write grants. Only admins can read these tables. Restricted accounts lose access to cloud RPCs and direct library reads. Suspension does not erase local copies, disable guest mode or remotely wipe an offline device. The console never requests private notes, credentials or raw Auth metadata. It displays identifiers, email, display name, account timestamps, role, account state, region, selected services, playlist names and counts, saved titles, watch statuses, priorities and tags. Provider IDs appear if the regional catalog is unavailable. Last sign-in is separate from activity. Usage and launches are untracked. The pending count comes from the moderation queue.

The integration uses the public project key and current user credentials. No service-role key is required. Never put privileged keys in public environment variables, client bundles, logs, SQL or Git. The PWA excludes console documents and API responses from its cache.

## Operations

Administrators can suspend, unblock, change roles, request recovery emails and record deletion requests. They cannot suspend, demote or delete themselves. Deletion requires a recorded request and exact entry of DELETE followed by a space and the account UUID. The database removes the Auth account and cascades through owned cloud rows. Shared metadata and audit identifiers remain. Local copies can persist. If a foreign key blocks deletion the transaction rolls back that operation and records failure.

Supabase recovery uses the account email from Auth and the project's configured Site URL. Configure that URL to point to WAHHList. The recipient follows the recovery link and chooses their own password. Admins see only the request outcome. A reset event means the request was authorized. Provider failures generate a separate reset_failed event. Delivery and password changes are not tracked.

The database serializes sensitive changes, limits each admin to 20 recorded actions per minute and limits accepted recovery requests to one per target per minute. Audit history records actor, target, time, action, success and limited details. Normal admins cannot modify or erase it. Unauthorized calls, malformed HTTP requests and over-limit calls are rejected before action logging.

## Tests

Use a fresh disposable PostgreSQL cluster with ON_ERROR_STOP enabled. Apply tests/sql/bootstrap.sql, tests/sql/admin-bootstrap.sql, all three migrations, tests/sql/policies.sql, tests/sql/admin.sql and tests/sql/moderation.sql in that order. The bootstrap files and synthetic operations are for local tests only.

For Edge, use the mocked cloud browser test described in SUPABASE.md. Keep the dummy variables set during both build and test. It reserves loopback port 54321. Rebuild with normal settings afterward.

## Moderation

Apply `20261226141828_moderation.sql` after 002. The connected development project has this migration. Keep review_internal outside the exposed API schemas. To grant access, an admin selects Users, opens an account and chooses Change role. No new role is granted at signup. Enter /moderation from Profile to establish a separate ten-minute path-scoped cookie. Reopen Profile if access expires.

| Capability | User | Moderator | Admin |
| --- | --- | --- | --- |
| Own library, notes and preferences | Yes | Yes | Yes |
| Review pending proposals | No | Unassigned or assigned to self | All |
| Read review history | No | Assigned submissions | All, including reviewer IDs |
| Manage accounts and see operational metrics | No | No | Yes |
| Read other people's private notes or edit audit events | No | No | No |

Trusted intake inserts a title or correction with title, proposal, six to twelve alphanumeric characters for submitter_mask, optional evidence and an existing content_id for corrections. Use a pseudonym unrelated to the account ID. Keep private data out of these fields. This release has no public submission or reply form. There are no production fixtures.

The first decision assigns the record to the reviewer. Reject and Request more information require a reason. The history tab includes all three outcomes. A request for information records a decision only. It does not contact the submitter. Approval does not overwrite provider data. A trusted operator must handle follow-up and return a revised proposal to pending. Admins can review any pending assignment.

The browser permission suite uses simulated Supabase responses. The disposable SQL tests exercise real policies, session checks and atomic audit writes. Never run test fixtures in the connected project.
