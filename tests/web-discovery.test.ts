import { expect, test } from "vitest";
import {
  rankWeb,
  readSearch,
  discoverWeb,
  upstreamError,
} from "../apps/web/src/lib/discovery.js";
import { rankCli as cliRank } from "../apps/cli/src/cli.js";
import type { Issue } from "../packages/core/src/index.js";
import { GitHub, GitHubError } from "../packages/core/dist/index.js";
const repo = {
  full_name: "o/r",
  html_url: "https://github.com/o/r",
  private: false,
  language: "Rust",
  topics: ["security"],
};
const raw = {
  id: 1,
  number: 1,
  title: "Improve docs",
  body: null,
  repository_url: "https://api.github.com/repos/o/r",
  html_url: "https://github.com/o/r/issues/1",
  state: "open",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-02T00:00:00Z",
  comments: 2,
  assignee: null,
  labels: [{ name: "good first issue" }],
};
const client = new GitHub({
  fetch: async (url) =>
    Response.json(
      url.includes("/search/issues")
        ? { items: [raw], incomplete_results: false }
        : url.endsWith("/repos/o/r")
          ? repo
          : [raw],
    ),
});
const now = Date.parse("2026-01-03T00:00:00Z");
test("web and CLI share ranking, explanations, fit, and classification for the same input", async () => {
  const data = await discoverWeb({ sort: "rank" }, { client, now });
  const issue = data.rows[0]!.issue;
  const issues: Issue[] = [{ ...issue, id: 3, labels: ["blocked"] }, issue];
  const prefs = { languages: ["Rust"], interests: ["security"] };
  const config = { weights: { goodFirst: 30 }, freshDays: 10 };
  expect(rankWeb(issues, now, prefs, config)).toEqual(
    cliRank(issues, now, prefs, config),
  );
  expect(rankWeb(issues, now, prefs, config).map((r) => r.issue.id)).toEqual([
    1, 3,
  ]);
});
test("discovers real-shaped global and repo fixtures through the same adapter", async () => {
  expect(
    (
      await discoverWeb(
        { sort: "rank", language: "Rust", level: "beginner" },
        { client, now },
      )
    ).rows,
  ).toHaveLength(1);
  expect(
    (await discoverWeb({ sort: "recent" }, { client, repository: "o/r", now }))
      .rows[0]?.issue.id,
  ).toBe(1);
  expect(
    (await discoverWeb({ sort: "rank", language: "Python" }, { client, now }))
      .rows,
  ).toEqual([]);
});
test("validates query inputs, including duplicates and unknown fields", () => {
  for (const q of ["sort=wrong", "q=x&q=y", "bad=value", "repo=../x"])
    expect(() => readSearch(new URL("https://example.org/?" + q))).toThrow();
  expect(
    readSearch(new URL("https://example.org/?language=Rust")).language,
  ).toBe("Rust");
});
test("translates throttling and upstream failures without exposing internals", () => {
  const reset = Date.now() + 30_000;
  expect(upstreamError(new GitHubError("raw", 429, reset)).status).toBe(429);
  expect(upstreamError(new Error("private")).status).toBe(502);
});
