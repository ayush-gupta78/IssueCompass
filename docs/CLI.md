# CLI

```sh
issuecompass discover --language rust
issuecompass repo vercel/next.js
issuecompass discover --topic cybersecurity
issuecompass discover --level beginner
issuecompass recommend --language python
issuecompass discover --format json
issuecompass discover --format csv --output results.csv
issuecompass auth status
```

Run `issuecompass <command> --help` for filters. Dates are inclusive UTC calendar dates; `--label` and `--interest` can repeat. `--language` filters candidates and, for `recommend`, also sets the language preference. `--anonymous` skips credentials. `GITHUB_TOKEN` takes precedence over `gh auth token`; if neither is configured the app runs anonymously. Auth status reports configuration, not token validity.

Results are ranked within a bounded candidate set, not across all of GitHub. Topic filtering starts with bounded GitHub repository search. Difficulty filters classify a larger bounded set and may return fewer rows than requested. GitHub quota or incomplete results can shorten a batch; warnings go to stderr. A successful empty query is distinct from an error. Use JSON for complete scoring evidence. CSV neutralizes spreadsheet formulas and preserves row order. Output files must not already exist.

Global beginner discovery prioritizes GitHub’s standard `good first issue` and `first timers only` labels when no custom label filter is given. The shared classifier still decides which candidates qualify.

From source, run `pnpm --filter issuecompass bundle`, then `pnpm smoke:cli` to inspect, install and exercise the npm tarball in an isolated directory. Add `--live` for one anonymous repository request. See [Release](RELEASE.md) for publication steps; the package is not published by these commands.
