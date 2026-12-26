# Supabase setup

Guest mode works without Supabase. Account features appear when the public project URL and anon key are configured. Check current Supabase Free plan terms and quotas before deployment.

1. Create a free project in the Supabase dashboard.
2. Find the project URL and anon public key in the project's API settings. The publishable key can also be used with the client. Never use a service-role or secret key.
3. In the SQL editor, run `supabase/migrations/001_library.sql` once in a new project. Review the migration before applying it to an existing project.
4. In Auth settings, enable email/password. Configure the site URL and allowed redirect URLs for your local or deployed origin. Email confirmation depends on your project settings and email delivery limits.
5. Copy the two Supabase entries from `.env.example` into `.env.local` and fill in the public values. Keep `.env.local` out of Git.
6. Restart `npm run dev`. Public variables are included at build time, so rebuild production after changing them.
7. Save a guest title and playlist, then sign up or sign in from Profile. Confirm your email if required. Review the migration choice, verify the account library, and choose whether to keep the guest copy. Sign out to return to the guest library.

## Migration and sync

Keep this device's data replaces the account library after an explicit choice. Use the cloud library leaves cloud data intact. Merge combines titles and same-name playlists, deduplicates memberships, and keeps cloud fields for duplicate titles. The guest copy remains until explicitly cleared after verification.

Account edits are saved to a separate per-user IndexedDB record first. A persisted operation ID makes retries safe after an interrupted request. Revision checks prevent overwriting another device's changes. A conflict requires a new explicit choice. Offline changes remain on this device and sync when the session and connection are available. Signing out preserves pending account changes locally for the next sign-in to the same account. Browser storage can still be cleared or evicted.

## Authorization

The migration enables RLS on every table. Authenticated users can read only their own profile, items, playlists, memberships, tags, notes, preferences and sync operations. Shared content metadata is readable by authenticated users. Anonymous users have no table access. Composite foreign keys enforce ownership of memberships and tags.

Writes go through authenticated `write_library` RPC. It derives the owner from `auth.uid()`, checks the revision and applies the snapshot atomically. `read_library` also derives the owner from the session. Neither RPC is executable by anonymous users. No service-role key is needed.

## Verification

Run `npm test` for validation, session, merge and retry tests. For SQL checks, use a disposable local PostgreSQL database, run `tests/sql/bootstrap.sql`, the migration, then `tests/sql/policies.sql` with `psql -v ON_ERROR_STOP=1`. The bootstrap creates test roles and a mock auth schema. Never run it against Supabase.

The optional browser test uses a production build with the temporary public URL `http://127.0.0.1:54321` and a dummy anon key. Set those environment variables for `npm run build`, then run `TEST_CLOUD_BROWSER=1 node --test tests/cloud-browser.test.mjs` with Edge installed. Rebuild without the dummy variables afterward. Real project verification requires configured credentials and an applied migration.

Apply migration 002 next for the [admin console](ADMIN.md). Only explicitly authorized admins can request and confirm account deletion.

## Smart Playlists

After migration 002, apply supabase/migrations/20261226144352_smart_playlists.sql once. Existing profile ownership and active-account RLS apply to the new JSON column. The snapshot RPCs retain older clients’ definitions when the key is omitted. Run tests/sql/smart.sql after migrations in the disposable test cluster only. See [sync behavior](DECISION-MODE.md).
