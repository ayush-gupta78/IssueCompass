# Web workspace

Run `pnpm install --frozen-lockfile` and `pnpm --filter @issuecompass/web dev`. Open `http://localhost:3000`. For the verified production path, run `pnpm build` then `pnpm --filter @issuecompass/web start`. Discover and Explore use live public GitHub issue search; Repositories shows metadata and open issues. Searches run on submission, not on keystrokes. `/` or Ctrl/Command+K focuses search. Expand an issue for its evidence, GitHub link and, if signed in, Bookmark.

## Environment and GitHub sign-in

- `GITHUB_TOKEN` is optional and server-only. It raises the quota for public discovery. No repository writes or private-repository discovery are used.
- Enable sign-in by setting `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `AUTH_GITHUB_ID`, and `AUTH_GITHUB_SECRET`. Copy the names from `.env.example` into `apps/web/.env.local` or set them in your environment. `AUTH_URL` is the exact origin used to open the browser, e.g. `http://localhost:3000`.
- Register a GitHub OAuth app you control with homepage matching `AUTH_URL` and callback `${AUTH_URL}/api/auth/callback/github`. Generate a secret privately, paste it into your local environment, and keep it out of Git. The app requests profile/email scope only, not `repo` permission. Linked provider accounts do not retain OAuth token values. See [migration instructions](DATABASE.md) before enabling sign-in.
- If auth/database settings are absent, public discovery still works and Account reports that sign-in is not configured. Live external GitHub OAuth and Neon verification require real credentials and are not claimed by the local PostgreSQL checks.

## API

Public reads: `GET /api/issues/search`, `GET /api/recommendations`, `GET /api/repositories/[owner]/[repo]`, and `GET /api/repositories/[owner]/[repo]/issues`. Search parameters include `q`, `language`, `topic`, `label`, `level`, `sort`, optional `repo`, and `format=json|csv` for export. Invalid inputs return 400; an upstream quota failure returns 429 with retry information.

Private routes: `GET/POST /api/bookmarks`, `DELETE /api/bookmarks/[id]`, `GET/PUT /api/preferences`. They use the database-backed Auth.js session, never a client-supplied user ID. Mutations require the same origin. Per-user recommendation results and account data are never shared through response caches.

For Vercel settings, preview/production separation and manual deployment boundaries, see [Release](RELEASE.md#vercel-settings). For local measurements, see [Performance](PERFORMANCE.md).
