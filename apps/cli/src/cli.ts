import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { Command, InvalidArgumentError, Option } from "commander";
import {
  GitHub,
  GitHubError,
  recommend as rankCli,
  exportJson,
  exportCsv,
} from "../../../packages/core/src/index.js";
import type {
  IssueFilters,
  Preferences,
  Recommendation,
} from "../../../packages/core/src/index.js";
type Auth =
  | { source: "GITHUB_TOKEN" | "gh"; token: string }
  | { source: "anonymous" };
function ghToken(): string | undefined {
  try {
    return execFileSync("gh", ["auth", "token", "--hostname", "github.com"], {
      encoding: "utf8",
      timeout: 2500,
      stdio: ["ignore", "pipe", "ignore"],
      maxBuffer: 8192,
    });
  } catch {
    return undefined;
  }
}
export function detectAuth(
  env: NodeJS.ProcessEnv = process.env,
  getGh = ghToken,
): Auth {
  const token = env.GITHUB_TOKEN?.trim();
  if (token) return { source: "GITHUB_TOKEN", token };
  const gh = getGh()?.trim();
  return gh ? { source: "gh", token: gh } : { source: "anonymous" };
}
const clean = (s: string) =>
  Array.from(s)
    .filter((c) => !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(c))
    .join("");
function table(rows: Recommendation[]): string {
  if (!rows.length) return "No matching issues. Try fewer filters.\n";
  return (
    [
      "SCORE  FIT   DIFFICULTY    REPOSITORY  ISSUE",
      ...rows.flatMap((r) => [
        String(r.suitability).padEnd(7) +
          String(r.fit ?? "—").padEnd(6) +
          r.difficulty.padEnd(14) +
          clean(r.issue.repository) +
          "  " +
          clean(r.issue.title).slice(0, 100),
        "       " +
          clean(r.issue.url) +
          "  •  " +
          r.confidence +
          " confidence: " +
          r.difficultyExplanation,
        "       " +
          (r.evidence
            .filter((e) => e.points !== 0)
            .map(
              (e) =>
                e.explanation +
                " (" +
                (e.points > 0 ? "+" : "") +
                e.points +
                ")",
            )
            .join(", ") || "No suitability signals applied"),
      ]),
    ].join("\n") + "\n"
  );
}
function text(value: string): string {
  const s = value.trim();
  if (!s || s.length > 100 || clean(s) !== s)
    throw new InvalidArgumentError(
      "Expected text containing 1–100 printable characters",
    );
  return s;
}
function date(value: string): string {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    throw new InvalidArgumentError("Expected a valid YYYY-MM-DD date");
  return value;
}
function count(s: string): number {
  const n = Number(s);
  if (!/^\d+$/.test(s) || !Number.isSafeInteger(n) || n < 1 || n > 100)
    throw new InvalidArgumentError("Expected an integer from 1 to 100");
  return n;
}
const multiple = (s: string, prev: string[]) => [...prev, text(s)];
export function createProgram(configure?: (program: Command) => void): Command {
  const program = new Command()
    .name("issuecompass")
    .version("0.1.0")
    .description("Find and rank real public GitHub issues");
  configure?.(program);
  for (const name of ["discover", "repo", "recommend"] as const) {
    const cmd = program
      .command(name)
      .description(
        name === "repo"
          ? "Rank open issues in a repository"
          : name === "recommend"
            ? "Rank issues using contribution preferences"
            : "Discover and rank public issues",
      );
    if (name === "repo") cmd.argument("<owner/repo>");
    cmd
      .option(
        "--language <name>",
        "GitHub language or preferred language for recommend",
        text,
      )
      .option("--topic <slug>", "GitHub repository topic", text)
      .option(
        "--repository <owner/repo>",
        "Scope global search to a repository",
        text,
      )
      .option("--organization <org>", "Scope search to an organization", text)
      .option("--keyword <text>", "Issue title or description phrase", text)
      .option("--label <label>", "Require a label (repeatable)", multiple, [])
      .option(
        "--interest <text>",
        "Preferred topic or label for recommend",
        multiple,
        [],
      )
      .option("--created-since <date>", "Created on or after YYYY-MM-DD", date)
      .option("--updated-since <date>", "Updated on or after YYYY-MM-DD", date)
      .addOption(
        new Option("--assignment <status>", "Filter assignees").choices([
          "assigned",
          "unassigned",
        ]),
      )
      .addOption(
        new Option("--level <level>", "Filter difficulty").choices([
          "beginner",
          "intermediate",
          "advanced",
          "unknown",
        ]),
      )
      .addOption(
        new Option("--format <format>", "Output format")
          .choices(["table", "json", "csv"])
          .default("table"),
      )
      .option("--output <file>", "Write to a new file (never overwrite)")
      .option("--limit <number>", "Maximum rows (1–100)", count, 10)
      .option("--anonymous", "Ignore configured credentials");
    cmd.action(async (...args: unknown[]) => {
      const o = cmd.opts(),
        filters: IssueFilters = {};
      for (const key of [
        "language",
        "topic",
        "repository",
        "organization",
        "keyword",
        "createdSince",
        "updatedSince",
        "assignment",
      ] as const)
        if (o[key] !== undefined) Object.assign(filters, { [key]: o[key] });
      if (o.label.length) filters.labels = o.label;
      if (
        filters.repository &&
        !/^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(filters.repository)
      )
        throw new InvalidArgumentError(
          "Expected a repository in owner/name format",
        );
      if (filters.organization && !/^[a-z0-9-]+$/i.test(filters.organization))
        throw new InvalidArgumentError("Expected a GitHub organization name");
      const auth: Auth = o.anonymous ? { source: "anonymous" } : detectAuth();
      const client = new GitHub(
        auth.source === "anonymous" ? {} : { token: auth.token },
      );
      const preferences: Preferences | undefined =
        name === "recommend"
          ? { languages: o.language ? [o.language] : [], interests: o.interest }
          : undefined;
      const candidates = o.level
        ? Math.min(Math.max(o.limit * 3, 20), 100)
        : o.limit;
      if (o.format === "table" && process.stderr.isTTY)
        process.stderr.write("Fetching public GitHub issues…\n");
      const data =
        name === "repo"
          ? await client.repository(String(args[0]), candidates, filters)
          : await client.discover(filters, candidates, {
              beginnerCandidates: o.level === "beginner",
            });
      const rows = rankCli(data.issues, Date.now(), preferences)
        .filter((r) => !o.level || o.level === r.difficulty)
        .slice(0, o.limit);
      if (data.partial)
        process.stderr.write(
          "Warning: results are partial due to GitHub or request budget limits.\n",
        );
      const content =
        o.format === "json"
          ? exportJson(rows)
          : o.format === "csv"
            ? exportCsv(rows)
            : table(rows);
      if (o.output) await writeFile(o.output, content, { flag: "wx" });
      else process.stdout.write(content);
    });
  }
  program
    .command("auth")
    .description("Inspect GitHub authentication")
    .command("status")
    .description(
      "Show the configured credential source (does not print or validate a token)",
    )
    .action(() => {
      const auth = detectAuth();
      process.stdout.write(
        auth.source === "anonymous"
          ? "Anonymous public discovery\n"
          : `GitHub credential configured via ${auth.source}\n`,
      );
    });
  return program;
}
export function reportError(error: unknown): number {
  let message = "Unexpected error";
  let code = 1;
  if (error instanceof GitHubError) {
    message = error.message;
    if (error.retryAt)
      message += " (retry after " + new Date(error.retryAt).toISOString() + ")";
  } else if (error instanceof InvalidArgumentError) {
    message = error.message;
    code = 2;
  } else if (error instanceof Error && "code" in error)
    message =
      error.code === "EEXIST"
        ? "Output file already exists; choose another path"
        : "Could not write the requested output file";
  process.stderr.write("Error: " + message + "\n");
  return code;
}

export { rankCli };
