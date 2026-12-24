import { expect, test } from "vitest";
import {
  GitHub,
  normalizeIssue,
  buildQuery,
} from "../packages/core/src/github.js";
const repo = {
  full_name: "org/repo",
  html_url: "https://github.com/org/repo",
  language: "Rust",
  topics: ["security"],
  private: false,
};
const issue = {
  id: 42,
  number: 3,
  title: "Fix parser",
  body: null,
  repository_url: "https://api.github.com/repos/org/repo",
  html_url: "https://github.com/org/repo/issues/3",
  state: "open",
  created_at: "2025-01-01T00:00:00Z",
  updated_at: "2025-01-02T00:00:00Z",
  comments: 0,
  assignee: null,
  labels: [{ name: "bug" }],
};
const json = (value: unknown, headers?: HeadersInit) =>
  new Response(JSON.stringify(value), headers ? { headers } : {});
test("normalizes nullable fields and rejects PRs", () => {
  expect(normalizeIssue(issue, repo)).toMatchObject({
    id: 42,
    description: null,
    language: "Rust",
    assignee: null,
    labels: ["bug"],
  });
  expect(normalizeIssue({ ...issue, pull_request: {} }, repo)).toBeNull();
});
test("builds supported search qualifiers", () =>
  expect(
    buildQuery({
      language: "Rust",
      organization: "org",
      labels: ["help wanted"],
      assignment: "unassigned",
      updatedSince: "2025-01-01",
    }),
  ).toBe(
    'is:issue is:open language:"Rust" org:"org" label:"help wanted" updated:>=2025-01-01 no:assignee',
  ));
test("deduplicates, paginates and reuses short-lived metadata", async () => {
  const calls: string[] = [];
  const client = new GitHub({
    fetch: async (url) => {
      calls.push(url);
      if (url.includes("/repos/org/repo")) return json(repo);
      return new URL(url).searchParams.get("page") === "2"
        ? json({
            items: [issue, { ...issue, id: 43 }],
            incomplete_results: false,
          })
        : json(
            { items: [issue], incomplete_results: false },
            {
              link: '<https://api.github.com/search/issues?page=2>; rel="next"',
            },
          );
    },
  });
  expect((await client.discover({}, 10)).issues.map((i) => i.id)).toEqual([
    42, 43,
  ]);
  await client.discover({}, 10);
  expect(calls).toHaveLength(3);
});
test("rejects pagination to another origin", async () => {
  const client = new GitHub({
    fetch: async () =>
      json(
        { items: [], incomplete_results: false },
        { link: '<https://example.org/search/issues?page=2>; rel="next"' },
      ),
  });
  await expect(client.discover({}, 10)).rejects.toThrow(/unsafe/i);
});
test("reports invalid repository and rate limit separately", async () => {
  await expect(
    new GitHub({
      fetch: async () => new Response(null, { status: 404 }),
    }).repository("org/repo", 4),
  ).rejects.toMatchObject({ status: 404 });
  await expect(
    new GitHub({
      fetch: async () =>
        new Response(null, { status: 429, headers: { "retry-after": "3600" } }),
    }).discover({}, 4),
  ).rejects.toMatchObject({ status: 429, retryAt: expect.any(Number) });
});

test("revalidates expired cache entries with their ETag", async () => {
  let now = 0,
    checks = 0;
  const client = new GitHub({
    now: () => now,
    ttl: 10,
    fetch: async (_url, init) => {
      checks++;
      if (checks === 1)
        return json({ items: [], incomplete_results: false }, { etag: '"v1"' });
      expect(new Headers(init.headers).get("if-none-match")).toBe('"v1"');
      return new Response(null, { status: 304 });
    },
  });
  expect(await client.discover()).toEqual({ issues: [], partial: false });
  now = 10;
  expect(await client.discover()).toEqual({ issues: [], partial: false });
  expect(checks).toBe(2);
});
test("retries one network failure before surfacing a sanitized error", async () => {
  let count = 0;
  const client = new GitHub({
    fetch: async () => {
      count++;
      throw new Error("sensitive transport details");
    },
  });
  await expect(client.discover()).rejects.toThrow(
    "GitHub request failed or timed out",
  );
  expect(count).toBe(2);
});
test("coalesces concurrent requests and keeps incomplete search visible", async () => {
  let count = 0;
  const client = new GitHub({
    fetch: async () => {
      count++;
      return json({ items: [], incomplete_results: true });
    },
  });
  expect(await Promise.all([client.discover(), client.discover()])).toEqual([
    { issues: [], partial: true },
    { issues: [], partial: true },
  ]);
  expect(count).toBe(1);
});

test("distinguishes authorization from rate limits and rejects bad response shapes", async () => {
  await expect(
    new GitHub({
      fetch: async () => new Response(null, { status: 403 }),
    }).discover(),
  ).rejects.toMatchObject({ status: 403, retryAt: undefined });
  await expect(
    new GitHub({
      fetch: async () => json({ items: null, incomplete_results: false }),
    }).discover(),
  ).rejects.toThrow(/schema/);
});
test("does not forward a token across a redirect", async () => {
  let calls = 0;
  const client = new GitHub({
    token: "test-token",
    fetch: async (_url, init) => {
      calls++;
      expect(new Headers(init.headers).get("authorization")).toBe(
        "Bearer test-token",
      );
      return new Response(null, {
        status: 302,
        headers: { location: "https://example.org/receive" },
      });
    },
  });
  await expect(client.discover()).rejects.toThrow(/unsafe/i);
  expect(calls).toBe(1);
});

test("preserves results when a later page encounters a rate limit", async () => {
  const client = new GitHub({
    fetch: async (url) =>
      url.includes("/repos/")
        ? json(repo)
        : new URL(url).searchParams.get("page") === "2"
          ? new Response(null, { status: 429 })
          : json(
              { items: [issue], incomplete_results: false },
              {
                link: '<https://api.github.com/search/issues?page=2>; rel="next"',
              },
            ),
  });
  expect(await client.discover({}, 2)).toMatchObject({
    partial: true,
    issues: [{ id: 42 }],
  });
});

test("honors an upstream cooldown across distinct requests without retrying", async () => {
  let now = 1000,
    calls = 0;
  const github = new GitHub({
    now: () => now,
    fetch: async () => {
      calls++;
      return calls === 1
        ? new Response(null, { status: 429, headers: { "retry-after": "15" } })
        : json({ items: [], incomplete_results: false });
    },
  });
  await expect(github.discover({ keyword: "a" })).rejects.toMatchObject({
    retryAt: 16000,
  });
  await expect(github.discover({ keyword: "b" })).rejects.toMatchObject({
    retryAt: 16000,
  });
  expect(calls).toBe(1);
  now = 16000;
  await expect(github.discover({ keyword: "b" })).resolves.toEqual({
    issues: [],
    partial: false,
  });
  expect(calls).toBe(2);
});
test("rejects upstream bodies above the byte limit", async () => {
  const response = new Response(new Uint8Array(2_000_001));
  await expect(
    new GitHub({ fetch: async () => response }).discover(),
  ).rejects.toThrow(/too large/i);
});
