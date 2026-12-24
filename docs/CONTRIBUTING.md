# Contributing

Use Node.js 24 and the pinned pnpm version. Run `pnpm install --frozen-lockfile`, `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`. Add tests for behavior changes. Never commit credentials.

For web work, run `pnpm --filter @issuecompass/web dev` and use the Playwright steps in [Web](WEB.md) and [Database](DATABASE.md). A real PostgreSQL integration run requires a disposable database and `TEST_DATABASE_URL`. Avoid GitHub traffic in browser regressions by intercepting only the relevant public requests at the Playwright boundary.

CI uses its own disposable PostgreSQL service. Use `pnpm smoke:cli` to verify distribution and `pnpm test:e2e` against a running production build. Do not run integration suites against hosted production databases.
