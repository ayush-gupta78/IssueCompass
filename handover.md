# Handover

Stage 3 (M6–M7) local release candidate verified; live credentialed integrations and release approval remain open. Authoritative spec preserved; stage approvals supersede original milestone gates.

## M0

Private workspace, strict TypeScript and tooling established; web and database reserved. First build exposed an empty recursive build; root now compiles directly. Next: core GitHub integration.

Verified frozen install and all five gates on local Node 26. Node 24 installation/runtime check remains for the final verification.

## M1

Canonical models and reusable GitHub REST adapter: Zod validation, bounded pagination, request coalescing, ETag and TTL, timeout and rate-limit errors, filters and PR exclusion. Five adapter tests plus workspace test passed; formatting, lint, typecheck and build passed. Next: recommendation engine. Git commits unavailable without local author identity; changes remain on stage-1-foundation.

M1 live check: built core returned three open cli/cli issue URLs. Moved core build output inside its package to resolve workspace dependencies correctly.

## M2

Implemented and documented exact initial weights, confidence, separate difficulty evidence, deterministic rank and personalized fit. All five gates passed (11 tests). Next: M3 installed CLI and export verification.

## M3 / Stage 1 complete

- `apps/cli/src/cli.ts`: Commander discovery, repo lookup, recommendations, filters, credential detection, output routing and error handling. `apps/cli/tsup.config.ts` bundles core, Commander and Zod. `packages/core/src/export.ts` owns CSV/JSON serialization.
- A fresh source directory on Node 24.0.0 and pnpm 10.32.1 passed `pnpm install --frozen-lockfile`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (28/28), and `pnpm build`. The bundle is approximately 500 KiB (112.6 kB npm tarball).
- `npm pack` and isolated `npm install` on Node 24.16.0 produced a working executable. All eight required command paths returned exit 0 in live anonymous smoke tests (issue commands capped at three results). Rust, beginner, and Python returned three rows each; the repository returned ranked Next.js issues; cybersecurity returned two rows and a partial-results warning. Live JSON and CSV agreed on ordered issue IDs. Installed table, JSON and CSV also agreed on ordered URLs over a fixed snapshot of real issues. Invalid input and existing-file protection returned nonzero; controlled auth status did not print the credential.
- `pnpm audit` and `pnpm audit --prod` returned no known vulnerabilities after dependency updates. GitHub token and GitHub CLI credential fallback are covered by controlled tests; no real credentials were available for live authenticated verification. Anonymous quota exhaustion was observed in an earlier smoke run and correctly surfaced with a retry time; repeat after quota reset succeeded. Results are intentionally bounded and can be partial.
- Work is on `stage-1-foundation`; the repository has no configured Git author identity, so no commit was created. Nothing was pushed, published or deployed.

## Next stage (await approval)

Start M4 with live product reference research and capture selected interfaces in `docs/DESIGN.md`. Build App Router discovery and repository exploration on the shared core; verify desktop/mobile rendering and the same-data CLI/web recommendation parity invariant. Then M5 adds Auth.js GitHub OAuth, Neon/Drizzle migrations, and protected account, bookmark and preference operations. Obtain test credentials only when needed. Do not begin Stage 2 until approved.

## M4

Stage 2 approved. Stage 1 staging index preserved byte-for-byte (index entry fingerprint `f0318ddc95d4747c053f1297dd2f79e317c62745158c97a5e16ee70fc311b011`); author identity remains unset. Built Next.js discovery, six workspace pages, repository metadata, export and public APIs with shared core. Formatting, lint, typecheck, 32 Vitest tests, production build and two Chromium Playwright tests passed. Initial Chromium inspection captured four viewport sizes; repository result, authenticated UI and final screenshots are revisited in M5. Next: persisted Auth.js, bookmarks and preferences and local PostgreSQL verification.

## M5 / Stage 2 implementation status

- Implemented GitHub OAuth with Auth.js, database-backed sessions, Drizzle PostgreSQL migrations, bookmarks and preferences. Account mutations are ownership-scoped and same-origin; OAuth token values are not persisted. Environment names are listed in `.env.example`; setup is documented in `docs/WEB.md` and `docs/DATABASE.md`.
- Migrated a disposable local PostgreSQL instance successfully, then reran the migration successfully. All 35 Vitest tests passed with PostgreSQL enabled, including recommendation parity and cross-user isolation. All four Playwright tests passed against the production build in Chromium, including sign-out, a real Auth.js database session seeded locally for testing, bookmark persistence/deletion and preference persistence across reload. This did not exercise a live GitHub OAuth callback or live Neon.
- Frozen install, formatting, lint, typecheck, production Next.js and CLI builds passed. Development and production dependency audits reported no known vulnerabilities after fixing flagged PostCSS and esbuild transitive versions. Reviewed provider scopes, server-only environment, private response caching and owner predicates.
- Rendered and inspected the six pages and key states; `docs/DESIGN.md` links the screenshots and explains which views used a public-data replay or a local test session. Live public discovery returned real issues; a live repository request hit the anonymous GitHub rate limit and returned 429 with a retry header. Repository results are covered by an adapter integration test and visual replay.
- CLI source tests and rebuild passed. The isolated CLI pack/install smoke approval timed out before execution; do not count it as passed. Stage 1's previous isolated verification remains recorded above.
- Stage 1 entries remain staged, with the original index fingerprint unchanged. Stage 2 changes remain unstaged/untracked, no Git identity was invented, and nothing was pushed, published or deployed.

Before claiming full Stage 2 verification: exercise the live OAuth round trip and Neon using operator-supplied infrastructure, verify an uncapped-by-quota live repository request, and complete the CLI installed-package regression when authorized. Do not begin Stage 3 without approval.

## M6

Re-audited the spec, preserved the separate Stage 1 index, added explicit Auth.js environment validation and bounded GitHub cooldown/body size/concurrency. Added CI and manual artifact preparation, Vercel configuration and automated isolated CLI package verification. The locally installed executable passed all eight required commands with controlled transport and returned real public `vercel/next.js` issues. No OAuth or Neon credentials were present. M7: final browser measurements, captures and clean-source validation.

## M7 / Final local release candidate

- Clean source verification on Node 24.16.0 and pnpm 10.32.1 passed frozen install, Prettier, ESLint, strict TypeScript, initial + repeat PostgreSQL migrations, 38/38 Vitest tests, Next.js 16.5.3 production build, CLI tsup bundle, both dependency audits, isolated npm pack/install and 4/4 Playwright tests against the production server. No tests were skipped in this run. Initial clean typecheck exposed tests that referenced unbuilt workspace outputs; the typecheck now builds those prerequisites and passed in a second fresh copy.
- Clean tarball: `/home/chaos/.hermes/cache/scratch/issuecompass-package-ZrkxTB/issuecompass-0.1.0.tgz`. The isolated executable passed all eight required command paths under deterministic transport, including controlled authenticated requests and exit checks. A separate installed executable returned real anonymous Next.js issues; live web repository and global search each returned 12 results. No repeated requests were sent during cooldown.
- Source and browser boundaries reviewed in `docs/SECURITY.md`. Added an original compass favicon, stronger skip-link focus, a compact loading state and visible retry timing. Captures and provenance are in `docs/screenshots/README.md`; measurements are in `docs/PERFORMANCE.md`. No Lighthouse or production RUM claim.
- `docs/RELEASE-CHECKLIST.md` traces the master spec. `docs/RELEASE.md` covers exact GitHub OAuth, Neon, Vercel, npm and rollback steps. GitHub Actions checks, manual deployment preflight and manual tarball artifact workflow are configured but not run on GitHub. Local CI-equivalent commands passed. Registry lookup returned 404; that is not proof of package-name ownership or publish eligibility.
- Stage 1 index fingerprint remains `f0318ddc95d4747c053f1297dd2f79e317c62745158c97a5e16ee70fc311b011`. No author identity was configured; subsequent work remains unstaged/untracked on `stage-1-foundation`. No push, publish, deploy or production migration.
- Next operator steps: configure their own repository-local Git author identity; review and commit scope; use a non-production Neon branch and GitHub OAuth app to verify the live callback, session persistence and authorization; verify one real authenticated GitHub API call; run hosted CI after an approved push; request separate publication and deployment approval. No fourth stage.

## v0.1.0 repository integration and Vercel verification

- Kept the Stage 1 index intact. Reviewed staged objects, working-tree modifications and untracked candidate files: no recognizable credential patterns, local environment files or generated outputs in the candidate. Added a Playwright authentication-state ignore rule. The web manifest now pins Node 24.x and pnpm 10.32.1 for Vercel in agreement with the root package-manager pin. README and release runbook document dashboard settings, OAuth and Neon.
- Fresh install from `apps/web` linked both workspace packages with the frozen lockfile. Reverified formatting, lint, strict types, 38 Vitest, 4 Playwright, both builds, twice-applied disposable PostgreSQL migrations, both dependency audits, isolated CLI pack/install and live public CLI repository lookup. Public production web runtime without app credentials returned 12 live recommendations; account sign-in was unavailable (Auth API 503) and protected bookmarks returned 401.
- Integration is blocked on user-supplied repository-local Git author name/email and operator GitHub CLI login. No commit or push was performed, no PR exists, and hosted CI and preview cannot be verified. Neither publication, deployment nor production migration was performed. The release runbook documents the remaining credentialed checks.
