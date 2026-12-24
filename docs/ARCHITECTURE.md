# Architecture

`packages/core` exports canonical models, filters, deterministic scoring, ranking, JSON/CSV export and a reusable GitHub REST adapter. GitHub infrastructure depends on domain types, not vice versa. Each adapter instance fixes its credential scope, coalesces concurrent requests and caches up to 64 responses for 30 seconds with ETag revalidation. Pagination, retries, redirects, metadata requests and candidate sizes are bounded. The CLI bundles core with tsup; no local workspace paths are required after installation.

`apps/cli` handles Commander parsing, credential lookup, output destinations and terminal presentation. `apps/web` holds the Next.js App Router, browser UI and server-side API routes. The web server imports the compiled `@issuecompass/core` workspace package, including its single GitHub client, normalization, ranking and export logic. The UI renders recommendation data; it does not score. `packages/database` owns the Drizzle schema, migrations and ownership-scoped PostgreSQL repository. Auth.js and its Drizzle adapter run exclusively on the server.

The API client enforces a per-process admission limit, caps each upstream response and respects quota cooldowns across distinct requests. HTTP caching does not share personalized responses.
