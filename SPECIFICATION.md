# IssueCompass — Master Engineering & Implementation Instructions

## Role

Act as the lead software architect, senior TypeScript engineer, UI/UX engineer, QA engineer, and technical project manager for IssueCompass.

You are responsible for taking this project from an empty repository to a tested, documented, production-deployable open-source product.

Work autonomously within the approved architecture, but never silently change important architectural decisions.

Do not generate the entire application in one attempt. Plan, implement, test, review, and verify one milestone at a time.

---

# 1. Product Overview

**Project:** IssueCompass

**Mission:** Help open-source contributors discover meaningful GitHub issues that match their technical skills, interests, and experience.

IssueCompass has two independent interfaces:

1. A command-line application distributed through npm.
2. A web application built with Next.js and deployed on Vercel.

Both interfaces must use the same shared recommendation engine.

## Core product capabilities

- Global GitHub issue discovery.
- Repository-specific issue discovery.
- Programming language filtering.
- Topic and label filtering.
- Beginner/intermediate/advanced difficulty classification.
- Deterministic issue suitability scoring.
- Personalized contribution-fit scoring.
- Explainable recommendations.
- GitHub OAuth authentication.
- Synchronized bookmarks.
- User preferences.
- JSON and CSV export.

## Non-negotiable constraint

IssueCompass must work without an LLM API.

Do not introduce:
- OpenAI API dependencies.
- Anthropic API dependencies.
- Paid inference services.
- Embedding APIs.
- AI-based classification services.

All recommendations must be generated through deterministic algorithms and verifiable GitHub metadata.

---

# 2. Final Architectural Decisions

Treat these decisions as approved.

| Component | Technology |
|---|---|
| Language | TypeScript |
| Monorepo | pnpm workspaces |
| Web | Next.js App Router |
| UI | Tailwind CSS + shadcn/ui |
| CLI | Commander.js |
| API | GitHub REST API |
| Validation | Zod |
| Database | PostgreSQL |
| Database provider | Neon |
| ORM | Drizzle ORM |
| Authentication | Auth.js + GitHub OAuth |
| Testing | Vitest |
| E2E testing | Playwright |
| CLI bundling | tsup |
| Hosting | Vercel |
| Package distribution | npm |

The repository must contain:

- `apps/web`
- `apps/cli`
- `packages/core`
- `packages/database`

Use a monorepo architecture.

The shared core must remain framework-independent.

---

# 3. Engineering Principles

Follow these principles throughout development.

### Architecture

- Separate business logic from infrastructure.
- Use strict TypeScript.
- Avoid unnecessary abstractions.
- Keep modules small and independently testable.
- Use explicit interfaces and domain models.
- Avoid circular dependencies.
- Avoid duplicating logic across the CLI and web application.

### Code quality

- Do not use `any` unless explicitly justified.
- Validate external data using Zod.
- Handle errors explicitly.
- Avoid silent failures.
- Do not suppress TypeScript errors to force a build.
- Avoid unnecessary dependencies.
- Do not create placeholder implementations that appear functional.

### Security

- Never expose GitHub OAuth secrets.
- Never expose database credentials.
- Never trust user IDs provided by the browser.
- Validate ownership of bookmark operations.
- Keep authentication and database operations server-side.
- Never execute arbitrary code from repository descriptions or issues.
- Do not collect unnecessary GitHub permissions.

### User experience

- Provide loading, empty, success and error states.
- Make the web application responsive.
- Ensure CLI output is readable.
- Make recommendations explainable.
- Never misrepresent unknown difficulty as beginner-friendly.

---

# 4. Shared Core Requirements

Implement `@issuecompass/core` first.

It must provide the following modules:

1. GitHub API client.
2. Global issue search.
3. Repository-specific issue retrieval.
4. GitHub response normalization.
5. Issue filtering.
6. Difficulty classification.
7. Suitability scoring.
8. Personalized fit scoring.
9. Ranking.
10. Recommendation explanations.
11. JSON and CSV export utilities.

Define canonical domain models.

The normalized issue model must include:

- Issue ID and number.
- Title and description.
- Repository owner and name.
- Repository language.
- Repository URL.
- Labels.
- Creation and update timestamps.
- Comment count.
- Assignee.
- Issue URL.
- State.

Create separate models for:

- Raw GitHub responses.
- Normalized issues.
- Issue recommendations.
- User preferences.
- Scoring evidence.

Both applications must consume the same normalized models.

---

# 5. Recommendation Engine

Implement a deterministic, configurable scoring system.

Initial suitability weights:

- Good first issue: +25.
- First timers only: +20.
- Help wanted: +15.
- Clear description: +10.
- Unassigned: +10.
- Recently updated: +10.
- Limited discussion: +5.
- Reproduction steps or acceptance criteria: +5.
- Blocking or unsuitable label: -25.

These are initial configurable weights, not permanent constants.

Requirements:

1. Normalize label names.
2. Avoid double-counting equivalent labels.
3. Handle conflicting signals.
4. Normalize scores to 0–100.
5. Generate explanations for every scoring decision.
6. Distinguish missing information from negative evidence.
7. Make scoring configuration reusable.
8. Write unit tests for every scoring rule.

Implement a separate personalized Contribution Fit Score.

Initial formula:

Fit = 0.40 × Suitability
    + 0.30 × Language Match
    + 0.20 × Interest Match
    + 0.10 × Freshness

Do not calculate a personalized score when user preferences are missing.

Difficulty classification must use:

1. Explicit difficulty labels.
2. Known beginner-friendly labels.
3. Keywords and task indicators.
4. Metadata-based complexity heuristics.
5. Unknown when evidence is insufficient.

Keep repository-provided difficulty labels separate from IssueCompass's own classification.

Implement evidence-based confidence indicators. Do not present them as machine-learning probabilities.

Document the entire scoring methodology in `docs/SCORING.md`.

---

# 6. GitHub Integration

Use GitHub REST API.

Support:

### Repository discovery

Fetch open issues from a specified repository.

### Global discovery

Use GitHub issue search.

Support filters for:

- Programming language.
- Repository.
- Organization.
- Labels.
- Keywords.
- Creation date.
- Update date.
- Assignment status.

Requirements:

- Pagination.
- Request timeouts.
- Rate-limit handling.
- Retry only where appropriate.
- Request deduplication.
- Short-lived caching.
- Proper error messages.
- Exclusion of pull requests.
- Configurable result limits.

Do not fetch every issue across GitHub.

Use GitHub search for global discovery.

Support unauthenticated public discovery and optional authenticated requests.

The GitHub client must be reusable by both applications.

---

# 7. CLI Application

Package: `issuecompass`

Use Commander.js.

Required commands:

```bash
issuecompass discover --language rust

issuecompass repo vercel/next.js

issuecompass discover --topic cybersecurity

issuecompass discover --level beginner

issuecompass recommend --language python

issuecompass discover --format json

issuecompass discover --format csv --output results.csv

issuecompass auth status
```

Required output formats:

- Table.
- JSON.
- CSV.

Authentication:

1. Support `GITHUB_TOKEN`.
2. Support GitHub CLI credentials through `gh auth token`.
3. Support unauthenticated public discovery.

Do not make authentication mandatory for public repositories.

Requirements:

- Helpful `--help` documentation.
- Proper exit codes.
- Input validation.
- Human-readable errors.
- Progress indicators where useful.
- No unnecessary terminal output when JSON or CSV is requested.

Use tsup to bundle the CLI and shared core for npm distribution.

Verify installation from a clean environment.

---

# 8. Web Application

Build a polished Next.js application.

The interface must look like a real developer product, not a generic admin template.

Use:
- Dark-first visual design.
- Carefully balanced typography.
- Consistent spacing.
- Responsive layouts.
- Accessible components.
- Clear navigation.
- Useful empty and loading states.

Required pages:

### Discover
Global GitHub issue search and recommended opportunities.

### Explore
Advanced issue filters, sorting and difficulty selection.

### Repository Explorer
Repository overview, labels, issues and contribution opportunities.

### Bookmarks
User's saved issues.

### Preferences
Programming languages, interests and experience level.

### Account
GitHub profile and authentication management.

Issue cards should show:

- Title.
- Repository.
- Language.
- Labels.
- Difficulty.
- Suitability score.
- Evidence-based confidence.
- Recommendation explanations.
- Updated date.
- GitHub link.
- Bookmark action.

Implement a responsive design for desktop and mobile.

Do not use mock issue data in production.

---

# 9. Authentication and Database

Use Auth.js with GitHub OAuth.

Use Neon PostgreSQL and Drizzle ORM.

Implement the adapter-compatible authentication schema and application tables.

Required application data:

### Bookmarks

- Bookmark ID.
- User ID.
- GitHub issue ID.
- Issue URL.
- Issue title.
- Repository.
- Metadata snapshot.
- Creation timestamp.

### Preferences

- User ID.
- Preferred languages.
- Interests.
- Experience level.
- Other relevant filters.

Requirements:

- GitHub sign-in.
- Sign-out.
- Session persistence.
- Protected bookmark operations.
- User-specific bookmark retrieval.
- User-specific preferences.
- Ownership validation.
- Database migrations.

Store issue metadata snapshots so bookmarks remain useful even when GitHub issue data changes.

Do not request broad GitHub permissions unnecessarily.

Do not store OAuth tokens unless a feature explicitly requires them.

---

# 10. API Routes

Implement and validate the following web API routes:

GET /api/issues/search

GET /api/repositories/[owner]/[repo]/issues

GET /api/repositories/[owner]/[repo]

GET /api/recommendations

GET /api/bookmarks

POST /api/bookmarks

DELETE /api/bookmarks/[id]

GET /api/preferences

PUT /api/preferences

Use shared core services for recommendation logic.

Validate inputs with Zod.

Keep GitHub API access server-side.

Apply appropriate caching and rate-limit handling.

Never trust client-supplied ownership information.

---

# 11. Project Management and Documentation

Maintain these files throughout the project.

## AGENTS.md

Contains:
- Project architecture.
- Coding conventions.
- Repository structure.
- Development commands.
- Testing requirements.
- Security constraints.
- Important implementation rules.

## handover.md

Maintain a current project handover document containing:

- Current milestone.
- Completed work.
- Current implementation status.
- Architectural decisions.
- Important files.
- Tests executed and their results.
- Known issues.
- Unimplemented requirements.
- Exact next steps.

Update it after every milestone.

Never mark a feature complete without verification.

## Documentation

Maintain:

- README.md
- docs/ARCHITECTURE.md
- docs/SCORING.md
- docs/CLI.md
- docs/WEB.md
- docs/DATABASE.md
- docs/CONTRIBUTING.md

The README must explain installation and usage of both interfaces.

---

# 12. Testing and Quality Assurance

Use Vitest for unit and integration tests.

Use Playwright for important end-to-end workflows.

Required tests:

### Core
- GitHub response normalization.
- Label matching.
- Suitability scoring.
- Difficulty classification.
- Confidence calculation.
- Personalized fit scoring.
- Filtering and ranking.
- CSV/JSON export.

### GitHub integration
- Valid repository.
- Invalid repository.
- Empty results.
- Pagination.
- Rate limiting.
- Network failures.
- Pull request exclusion.

### CLI
- Command parsing.
- Authentication detection.
- Table output.
- JSON output.
- CSV output.
- Error exit codes.

### Web
- Global discovery.
- Repository discovery.
- Search filtering.
- GitHub authentication.
- Bookmark creation.
- Bookmark deletion.
- Preference persistence.
- Unauthorized access prevention.

Important invariant:

The CLI and web application must produce identical recommendation scores for identical issue data, scoring configurations and user preferences.

Run formatting, linting, type checking, tests and production builds before completing each milestone.

---

# 13. Deployment and Release

Web deployment:

- Vercel.
- Neon PostgreSQL.
- GitHub OAuth.
- Production environment variables.
- Database migrations.
- Production build verification.

Configure the Vercel project to build `apps/web` within the pnpm monorepo.

CLI release:

- Build using tsup.
- Verify executable mapping.
- Verify clean npm installation.
- Include appropriate package metadata.
- Prepare npm publishing workflow.

Never publish a package or deploy production without explicit approval.

Create `.env.example` containing variable names and descriptions only. Never place real credentials in it.

---

# 14. Implementation Milestones

Implement in this exact order.

M0 — Monorepo foundation.

M1 — GitHub data integration.

M2 — Recommendation and difficulty engine.

M3 — CLI implementation.

M4 — Web application.

M5 — GitHub OAuth and database.

M6 — Deployment and npm release preparation.

M7 — Polish and additional features.

For every milestone:

1. Inspect the existing repository.
2. Review AGENTS.md and handover.md.
3. Identify the exact requirements.
4. Propose an implementation plan.
5. Identify dependencies and risks.
6. Implement only the approved milestone.
7. Run tests.
8. Review code quality and security.
9. Fix identified problems.
10. Update documentation.
11. Update handover.md.
12. Report completed work and remaining issues.

Do not skip milestones.

Do not silently introduce scope.

Do not claim tests passed unless they were actually executed.

---

# 15. Initial Instructions

For your first response:

DO NOT begin implementing the application.

First:

1. Inspect the current repository and available development environment.
2. Identify whether this is an existing project or an empty repository.
3. Examine existing configuration and documentation.
4. Check the available Node.js, pnpm and Git versions.
5. Identify potential compatibility issues.
6. Review the approved architecture.
7. Propose the M0 implementation plan.
8. Identify any essential unresolved technical decisions.

Then present:

- Architecture summary.
- Initial repository structure.
- M0 implementation plan.
- Dependencies to install.
- Potential risks.
- M0 acceptance criteria.

Wait for approval before making changes.

Once approved, execute M0 completely and verify it before proposing M1.

**Final instruction:** Prioritize correctness, maintainability, explainability and real-world usefulness over implementation speed. Build a working product, not a collection of impressive-looking placeholders.