import { z } from "zod";
import { matches } from "./model.js";
import type { Issue, IssueFilters } from "./model.js";
const origin = "https://api.github.com";
const repoName = /^[a-z\d-]+\/[\w.-]+$/i;
const webUrl = z
  .url()
  .refine((value) => new URL(value).origin === "https://github.com");
const repositorySchema = z.object({
  full_name: z.string().regex(repoName),
  html_url: webUrl,
  language: z.string().nullable(),
  topics: z.array(z.string()).default([]),
  private: z.boolean(),
  description: z.string().nullable().optional(),
  stargazers_count: z.number().int().nonnegative().optional(),
});
const issueSchema = z.object({
  id: z.number().int().positive(),
  number: z.number().int().positive(),
  title: z.string(),
  body: z.string().nullable(),
  repository_url: z.url(),
  html_url: webUrl,
  state: z.enum(["open", "closed"]),
  created_at: z.iso.datetime({ offset: true }),
  updated_at: z.iso.datetime({ offset: true }),
  comments: z.number().int().nonnegative(),
  assignee: z.object({ login: z.string() }).nullable(),
  labels: z.array(z.union([z.string(), z.object({ name: z.string() })])),
  pull_request: z.unknown().optional(),
});
export type RawIssue = z.infer<typeof issueSchema>;
export type RawRepository = z.infer<typeof repositorySchema>;
const searchSchema = z.object({
  items: z.array(z.unknown()),
  incomplete_results: z.boolean(),
});
export class GitHubError extends Error {
  constructor(
    message: string,
    public readonly status = 0,
    public readonly retryAt?: number,
  ) {
    super(message);
    this.name = "GitHubError";
  }
}
function parse<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
  const parsed = schema.safeParse(data);
  if (!parsed.success)
    throw new GitHubError("Unexpected response schema from GitHub");
  return parsed.data;
}
export function normalizeIssue(
  input: unknown,
  repository: unknown,
): Issue | null {
  const i = parse(issueSchema, input),
    r = parse(repositorySchema, repository);
  if (i.pull_request !== undefined || r.private) return null;
  const [owner = "", repositoryName = ""] = r.full_name.split("/");
  return {
    id: i.id,
    number: i.number,
    title: i.title,
    description: i.body,
    repository: r.full_name,
    owner,
    repositoryName,
    language: r.language,
    repositoryUrl: r.html_url,
    topics: r.topics,
    labels: i.labels.map((l) => (typeof l === "string" ? l : l.name)),
    createdAt: i.created_at,
    updatedAt: i.updated_at,
    comments: i.comments,
    assignee: i.assignee?.login ?? null,
    url: i.html_url,
    state: i.state,
  };
}
const quote = (s: string) =>
  '"' + s.replace(/["\\\u0000-\u001f]/g, " ").trim() + '"';
export function buildQuery(f: IssueFilters): string {
  const q = ["is:issue", "is:open"];
  if (f.keyword) q.push(quote(f.keyword));
  if (f.language) q.push("language:" + quote(f.language));
  if (f.repository) q.push("repo:" + quote(f.repository));
  if (f.organization) q.push("org:" + quote(f.organization));
  for (const l of f.labels ?? []) q.push("label:" + quote(l));
  if (f.createdSince) q.push("created:>=" + f.createdSince);
  if (f.updatedSince) q.push("updated:>=" + f.updatedSince);
  if (f.assignment)
    q.push(f.assignment === "unassigned" ? "no:assignee" : "-no:assignee");
  return q.join(" ");
}
function trusted(value: string): URL {
  let u: URL;
  try {
    u = new URL(value, origin);
  } catch {
    throw new GitHubError("Unsafe GitHub URL");
  }
  if (u.origin !== origin || u.username || u.password)
    throw new GitHubError("Unsafe GitHub URL");
  return u;
}
async function readJson(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new GitHubError("Invalid JSON returned by GitHub");
  const decoder = new TextDecoder();
  let length = 0,
    text = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 2_000_000) {
        await reader.cancel();
        throw new GitHubError("GitHub response is too large");
      }
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } catch (error) {
    if (error instanceof GitHubError) throw error;
    throw new GitHubError("Invalid JSON returned by GitHub");
  } finally {
    reader.releaseLock();
  }
}
interface Page {
  body: unknown;
  link: string | null;
  etag: string | null;
  expires: number;
}
interface Options {
  token?: string;
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
  now?: () => number;
  ttl?: number;
  timeout?: number;
}
export interface Discovery {
  issues: Issue[];
  partial: boolean;
}
export class GitHub {
  #cooldown: GitHubError | undefined;
  #cache = new Map<string, Page>();
  #inflight = new Map<string, Promise<Page>>();
  constructor(private readonly options: Options = {}) {}
  #now() {
    return this.options.now?.() ?? Date.now();
  }
  async #fetchPage(url: string, old?: Page): Promise<Page> {
    const headers = new Headers({
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "IssueCompass",
    });
    if (this.options.token)
      headers.set("authorization", "Bearer " + this.options.token);
    if (old?.etag) headers.set("if-none-match", old.etag);
    const request = this.options.fetch ?? fetch;
    let attempt = 0,
      redirects = 0;
    for (;;) {
      let response: Response;
      try {
        response = await request(url, {
          headers,
          redirect: "manual",
          signal: AbortSignal.timeout(this.options.timeout ?? 8000),
        });
      } catch {
        if (attempt++ < 1) continue;
        throw new GitHubError("GitHub request failed or timed out");
      }
      if (response.status === 304 && old)
        return { ...old, expires: this.#now() + (this.options.ttl ?? 30_000) };
      if ([301, 302, 307, 308].includes(response.status) && redirects++ < 3) {
        const location = response.headers.get("location");
        if (location) {
          url = trusted(new URL(location, url).href).href;
          continue;
        }
      }
      const retry = response.headers.get("retry-after"),
        reset = response.headers.get("x-ratelimit-reset");
      if (
        response.status === 429 ||
        (response.status === 403 &&
          (retry !== null ||
            response.headers.get("x-ratelimit-remaining") === "0"))
      ) {
        const retryAt =
          retry !== null
            ? /^\d+$/.test(retry)
              ? this.#now() + 1000 * Number(retry)
              : Date.parse(retry)
            : reset !== null
              ? 1000 * Number(reset)
              : this.#now() + 60_000;
        const until =
          Number.isFinite(retryAt) &&
          retryAt <= 8.64e15 &&
          retryAt > this.#now()
            ? retryAt
            : this.#now() + 60_000;
        const limit = new GitHubError(
          "GitHub rate limit reached; try again later",
          response.status,
          until,
        );
        if (until > (this.#cooldown?.retryAt ?? 0)) this.#cooldown = limit;
        throw limit;
      }
      if (
        [502, 503, 504].includes(response.status) &&
        retry === null &&
        attempt++ < 1
      )
        continue;
      if (!response.ok)
        throw new GitHubError(
          response.status === 404
            ? "GitHub repository or resource not found"
            : response.status === 401
              ? "GitHub rejected the supplied credentials"
              : `GitHub request failed (HTTP ${response.status})`,
          response.status,
        );
      const body = await readJson(response);
      return {
        body,
        link: response.headers.get("link"),
        etag: response.headers.get("etag"),
        expires: this.#now() + (this.options.ttl ?? 30_000),
      };
    }
  }
  async #get(value: string): Promise<Page> {
    const url = trusted(value).href,
      old = this.#cache.get(url);
    if (old && old.expires > this.#now()) return old;
    const existing = this.#inflight.get(url);
    if (existing) return existing;
    if (this.#cooldown && (this.#cooldown.retryAt ?? 0) > this.#now())
      throw this.#cooldown;
    if (this.#inflight.size >= 8)
      throw new GitHubError(
        "GitHub request capacity reached",
        429,
        this.#now() + 5_000,
      );
    const pending = this.#fetchPage(url, old)
      .then((page) => {
        this.#cache.delete(url);
        if (this.#cache.size >= 64) {
          const key = this.#cache.keys().next().value;
          if (key) this.#cache.delete(key);
        }
        this.#cache.set(url, page);
        return page;
      })
      .finally(() => this.#inflight.delete(url));
    this.#inflight.set(url, pending);
    return pending;
  }
  async discover(
    f: IssueFilters = {},
    limit = 20,
    options: { beginnerCandidates?: boolean } = {},
  ): Promise<Discovery> {
    if (f.topic && !f.repository) return this.#topic(f, limit);
    const q = new URLSearchParams({
      q:
        buildQuery(f) +
        (options.beginnerCandidates && !f.labels?.length
          ? ' label:"good first issue","first timers only"'
          : ""),
      per_page: String(Math.max(1, Math.min(limit, 50))),
      sort: "updated",
      order: "desc",
    });
    return this.#collect("/search/issues?" + q, f, limit);
  }
  async #topic(f: IssueFilters, limit: number): Promise<Discovery> {
    if (!f.topic || !/^[a-z0-9-]{1,50}$/i.test(f.topic))
      throw new GitHubError("Expected a GitHub topic slug");
    const q = new URLSearchParams({
      q: [
        "topic:" + f.topic,
        "is:public",
        ...(f.language ? ["language:" + quote(f.language)] : []),
        ...(f.organization ? ["org:" + quote(f.organization)] : []),
      ].join(" "),
      sort: "updated",
      order: "desc",
      per_page: "8",
    });
    const data = parse(
      z.object({
        items: z.array(repositorySchema),
        incomplete_results: z.boolean(),
      }),
      (await this.#get("/search/repositories?" + q)).body,
    );
    const issues: Issue[] = [];
    let partial = data.incomplete_results;
    for (const r of data.items) {
      try {
        const result = await this.repository(
          r.full_name,
          Math.min(limit - issues.length, 8),
          f,
        );
        issues.push(...result.issues);
        partial ||= result.partial;
        if (issues.length >= limit) break;
      } catch (error) {
        if (
          error instanceof GitHubError &&
          error.retryAt !== undefined &&
          issues.length
        )
          return { issues, partial: true };
        throw error;
      }
    }
    return {
      issues,
      partial: partial || (issues.length < limit && data.items.length === 8),
    };
  }
  async repositoryInfo(name: string) {
    if (
      !repoName.test(name) ||
      name.split("/").some((x) => x === "." || x === "..")
    )
      throw new GitHubError(
        "Expected a GitHub repository in owner/name format",
      );
    const repository = parse(
      repositorySchema,
      (await this.#get("/repos/" + name)).body,
    );
    if (repository.private)
      throw new GitHubError("GitHub repository or resource not found", 404);
    return repository;
  }
  async repository(
    name: string,
    limit = 20,
    f: IssueFilters = {},
  ): Promise<Discovery> {
    if (
      !repoName.test(name) ||
      name.split("/").some((x) => x === "." || x === "..")
    )
      throw new GitHubError(
        "Expected a GitHub repository in owner/name format",
      );
    const path = "/repos/" + name,
      r = parse(repositorySchema, (await this.#get(path)).body);
    if (r.private)
      throw new GitHubError("Only public repositories are supported");
    return this.#collect(
      path +
        "/issues?" +
        new URLSearchParams({
          state: "open",
          sort: "updated",
          per_page: "50",
        }),
      f,
      limit,
      r,
    );
  }
  async #collect(
    path: string,
    f: IssueFilters,
    limit: number,
    repo?: RawRepository,
  ): Promise<Discovery> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 200)
      throw new GitHubError("Result limit must be an integer from 1 to 200");
    const issues: Issue[] = [],
      visited = new Set<string>(),
      seen = new Set<number>();
    let partial = false,
      next: string | undefined = path;
    const repositories = new Map<string, RawRepository>();
    let metadata = 0;
    while (next && visited.size < 5 && issues.length < limit) {
      const url = trusted(next).href;
      if (visited.has(url)) {
        partial = true;
        break;
      }
      visited.add(url);
      let page: Page;
      try {
        page = await this.#get(url);
      } catch (error) {
        if (
          error instanceof GitHubError &&
          error.retryAt !== undefined &&
          issues.length
        )
          return { issues, partial: true };
        throw error;
      }
      const data = repo
        ? {
            items: parse(z.array(z.unknown()), page.body),
            incomplete_results: false,
          }
        : parse(searchSchema, page.body);
      partial ||= data.incomplete_results;
      next = page.link?.match(/<([^>]+)>\s*;\s*rel="next"/)?.[1];
      for (const raw of data.items) {
        const item = parse(issueSchema, raw);
        if (
          item.state !== "open" ||
          item.pull_request !== undefined ||
          seen.has(item.id)
        )
          continue;
        let r = repo;
        if (!r) {
          const repoUrl = trusted(item.repository_url);
          if (!repoUrl.pathname.startsWith("/repos/"))
            throw new GitHubError("Unsafe repository metadata URL");
          try {
            r = repositories.get(repoUrl.href);
            if (!r) {
              if (metadata >= Math.min(limit * 3, 40)) {
                partial = true;
                return { issues, partial };
              }
              metadata++;
              r = parse(repositorySchema, (await this.#get(repoUrl.href)).body);
              repositories.set(repoUrl.href, r);
            }
          } catch (e) {
            if (
              e instanceof GitHubError &&
              (e.status === 404 || e.retryAt !== undefined)
            ) {
              partial = true;
              if (e.retryAt !== undefined) {
                if (issues.length === 0) throw e;
                return { issues, partial };
              }
              continue;
            }
            throw e;
          }
        }
        const issue = normalizeIssue(item, r);
        seen.add(item.id);
        if (issue && matches(issue, f)) {
          issues.push(issue);
          if (issues.length === limit) break;
        }
      }
    }
    return {
      issues,
      partial: partial || Boolean(next && issues.length < limit),
    };
  }
}
