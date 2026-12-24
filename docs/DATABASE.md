# Database

IssueCompass uses Drizzle ORM with `pg` on Neon PostgreSQL; the same driver and migrations run on standard PostgreSQL for integration testing. Set `DATABASE_URL` to a Neon connection URI including its TLS options, then from the root run `pnpm --filter @issuecompass/database migrate`. Set the same variable for the web service. Use the least-privileged runtime role that can read/write the application tables and a migration role with the DDL rights it needs. For local migration, export the local URL in your shell; the Drizzle CLI does not read `apps/web/.env.local`.

The versioned migration in `packages/database/drizzle/` defines Auth.js users, accounts, sessions and verification tokens, plus bookmarks and preferences. User deletion cascades via foreign keys. Bookmarks are unique by user and GitHub issue ID; snapshots persist issue title, URL, repository and display metadata. Preference upserts and every bookmark query include the session-derived user ID. Deletion checks owner and bookmark ID together and returns the same 404 for missing and non-owned IDs. OAuth scope and expiry columns exist for adapter compatibility; IssueCompass does not store OAuth tokens.

## Verification

For disposable local PostgreSQL, apply migrations then export `TEST_DATABASE_URL` to run the real integration tests: `pnpm test`. To run the browser authentication test, start the web app against the same database with local-only Auth.js settings, set `PLAYWRIGHT_BASE_URL` and `TEST_DATABASE_URL`, then run `pnpm --filter @issuecompass/web exec playwright test`. The test creates a short-lived database-backed Auth.js session, exercises the logged-in application and removes its data. It does not impersonate a successful GitHub OAuth callback or operate on Neon.

Use a direct Neon connection for migration and a pooled URL for runtime. Check the target and take a checkpoint before production DDL; follow [Release](RELEASE.md#external-verification-before-approval).
