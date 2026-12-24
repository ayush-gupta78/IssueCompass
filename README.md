# IssueCompass

Find public GitHub issues that match your skills and interests. Use the standalone CLI or the web workspace. The web app supports GitHub sign-in, bookmarks and contribution preferences when configured.

![IssueCompass discovery with ranked issues and expanded recommendation evidence](docs/screenshots/discover-desktop.png)

- Discover and filter open issues by repository, language, topic, label, or difficulty.
- See why an issue ranks where it does, including confidence and optional contribution fit.
- Export JSON or CSV and sync bookmarks and preferences after signing in with GitHub.

The CLI is installable from a local build. This revision has not been published to npm or deployed.

## Local CLI installation

Use Node.js 24 or later and pnpm 10.32.1. From the workspace root:

```sh
pnpm install --frozen-lockfile
pnpm build
(cd apps/cli && npm pack)
npm install -g ./apps/cli/issuecompass-0.1.0.tgz
issuecompass discover --language rust
```

No GitHub login is required for public discovery. See [CLI usage](docs/CLI.md), [scoring](docs/SCORING.md), and [contributing](docs/CONTRIBUTING.md). The package has not been published.

## Web app

Run `pnpm --filter @issuecompass/web dev` and open `http://localhost:3000`. Public discovery needs no credentials. For GitHub OAuth, database migrations and browser tests, see [Web](docs/WEB.md) and [Database](docs/DATABASE.md).

## Architecture and contributing

`packages/core` powers both the Commander CLI and Next.js web app. Suitability is a weighted sum of visible GitHub signals; fit adds language, interest, and freshness without an LLM. See [Architecture](docs/ARCHITECTURE.md), [Scoring](docs/SCORING.md), [Contributing](docs/CONTRIBUTING.md), and the [release checklist](docs/RELEASE-CHECKLIST.md). Licensed under [MIT](LICENSE).

## Vercel deployment

After the implementation has been integrated, import `ayush-gupta78/IssueCompass` as a Next.js project. Set Root Directory to `apps/web`, enable source files outside the root, select Node.js 24.x, and leave Output Directory at the Next.js default. Use `pnpm install --frozen-lockfile` for install and `pnpm build` for build. Set `ENABLE_EXPERIMENTAL_COREPACK=1` in Vercel to use the root `packageManager` pin. Git-triggered deploys are disabled in `apps/web/vercel.json`; use the approved manual flow in [Release runbook](docs/RELEASE.md#vercel-settings).

You can run public discovery with no app credentials; `GITHUB_TOKEN` is optional for a higher quota. To enable account features, configure `DATABASE_URL`, `AUTH_SECRET`, `AUTH_URL`, `AUTH_GITHUB_ID`, and `AUTH_GITHUB_SECRET` as server-only environment variables. Follow the runbook for Neon migrations and GitHub OAuth before enabling sign-in.
