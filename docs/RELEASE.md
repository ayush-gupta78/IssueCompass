# Release runbook

## Local candidate

```sh
pnpm install --frozen-lockfile
pnpm format:check && pnpm lint && pnpm typecheck
pnpm test
pnpm build
pnpm audit && pnpm audit --prod
pnpm smoke:cli --live
```

For database/browser checks, use a disposable migrated PostgreSQL database and follow [DATABASE](DATABASE.md). The CI workflow provisions its own PostgreSQL service without production secrets. The manually dispatched Release preparation workflow builds and uploads a tarball only; it has no publish or deploy permission. The separate Deployment preflight workflow is also manual and runs the full build and browser gates without Vercel access.

## External verification before approval

1. Create or choose a non-production Neon branch. Retrieve its direct URL and pooled runtime URL privately. Confirm the branch, database, and role; take a branch/backup checkpoint before DDL. With the direct URL in `DATABASE_URL`, run `pnpm --filter @issuecompass/database migrate` and verify `SELECT current_database(), current_user` on that same connection. Set the pooled URI, with Neon TLS options preserved, for the app and verify sign-in and persistence there. Never run integration tests on production.
2. In GitHub Settings → Developer settings → OAuth Apps, register an app for the exact candidate origin. Set `AUTH_URL` to that origin and the callback to `<origin>/api/auth/callback/github`. Fill `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, and a fresh private `AUTH_SECRET` (32+ characters). Open Account, sign in, accept the narrow scopes, verify return to the intended host and refresh persistence, save and remove a bookmark, sign out, and confirm `/api/bookmarks` returns 401. Do not paste credentials or session cookies into logs or chat.
3. Configure `GITHUB_TOKEN` privately or use `gh auth login`. Confirm `issuecompass auth status`, then run `issuecompass repo vercel/next.js --limit 3 --format json` without `--anonymous`. Verify real results and preserve only redacted evidence. Do not retry before a returned quota reset.

## Vercel settings

Use Node 24, framework Next.js, project Root Directory `apps/web`, and enable Include source files outside of the Root Directory so the workspace packages and lockfile are available. Use install command `pnpm install --frozen-lockfile`, build command `pnpm build`, and leave Output Directory at the Next.js default. Keep `apps/web/vercel.json` in that project root. In Settings → Environment Variables, set the non-secret build variable `ENABLE_EXPERIMENTAL_COREPACK=1` in each target environment so the matching workspace-root and web `packageManager` fields pin pnpm 10.32.1. Confirm the Node and pnpm versions in the first hosted build log. Git-triggered deployment is disabled. Enter the same server-only environment names as local setup, separately for Preview and Production, for their exact origins. Do not add a migration to the build command. Verify migration on a Neon branch, then run it in an approved change window with the direct migration role. Retain previous deployment and database checkpoint for recovery.

## Human-approved release only

Before committing, configure a repository-local Git author identity and verify GitHub CLI login (`gh auth status`). Review the staged foundation and subsequent implementation, push the reviewed feature branch, and open a PR targeting `main`. Require passing hosted CI on that exact revision. Do not push directly to `main` or merge without approval. Check package-name ownership and version availability with `npm view issuecompass version`; if the name is unavailable, obtain a decision rather than silently changing it. To publish an approved, inspected tarball, run `npm publish /absolute/path/to/issuecompass-0.1.0.tgz --access public` from the authorized npm account. Verify `npm view issuecompass@0.1.0 version` and reinstall the registry artifact. These commands were not executed.

After explicit deploy approval and linking the monorepo from the repo root with `vercel link --repo` and selecting the correct project, run `vercel pull --yes --environment=preview`, `vercel build`, then `vercel deploy --prebuilt` for a candidate. After successful live checks and a separate production approval, run `vercel pull --yes --environment=production`, `vercel build --prod`, then `vercel deploy --prebuilt --prod`. Configure credentials through the platform or CLI, not command arguments. If production smoke fails, use the Vercel deployment rollback UI to promote the known-good deployment; coordinate database rollback separately with the operator. None of those remote steps were executed.
