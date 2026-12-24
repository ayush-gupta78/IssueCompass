import {
  GitHub,
  GitHubError,
  recommend,
  exportJson,
  exportCsv,
} from "@issuecompass/core";
import type {
  IssueFilters,
  Preferences,
  Issue,
  ScoringConfig,
} from "@issuecompass/core";
import { z } from "zod";
const searchText = z
  .string()
  .trim()
  .max(100)
  .regex(/^[^\p{Cc}\p{Cf}]*$/u)
  .optional();
export const repoName = z
  .string()
  .max(140)
  .regex(/^[A-Za-z0-9-]+\/(?!\.\.?$)[A-Za-z0-9_.-]+$/);
export const searchSchema = z
  .object({
    q: searchText,
    language: searchText,
    topic: z
      .string()
      .max(50)
      .regex(/^[a-z0-9-]*$/i)
      .optional(),
    label: searchText,
    repo: z.union([repoName, z.literal("")]).optional(),
    level: z
      .enum(["", "beginner", "intermediate", "advanced", "unknown"])
      .optional(),
    sort: z.enum(["rank", "recent", "suitability"]).default("rank"),
    format: z.enum(["json", "csv"]).optional(),
  })
  .strict();
export const github = new GitHub(
  process.env.GITHUB_TOKEN ? { token: process.env.GITHUB_TOKEN } : {},
);
export function rankWeb(
  issues: readonly Issue[],
  time: number,
  preferences?: Preferences,
  config?: ScoringConfig,
) {
  return recommend(issues, time, preferences, config);
}
export function readSearch(url: URL) {
  const pairs = Array.from(url.searchParams);
  if (new Set(pairs.map(([key]) => key)).size !== pairs.length)
    throw new Error("Duplicate query parameters");
  return searchSchema.parse(Object.fromEntries(pairs));
}
export async function discoverWeb(
  query: z.infer<typeof searchSchema>,
  options: {
    client?: Pick<GitHub, "discover" | "repository">;
    repository?: string;
    preferences?: Preferences & { unassignedOnly?: boolean };
    now?: number;
  } = {},
) {
  const filter: IssueFilters = {};
  if (query.q) filter.keyword = query.q;
  if (query.language) filter.language = query.language;
  if (query.topic) filter.topic = query.topic;
  if (query.label) filter.labels = [query.label];
  if (query.repo) filter.repository = query.repo;
  if (options.preferences?.unassignedOnly) filter.assignment = "unassigned";
  const client = options.client ?? github;
  const result = options.repository
    ? await client.repository(options.repository, query.level ? 24 : 12, filter)
    : await client.discover(filter, query.level ? 24 : 12, {
        beginnerCandidates: query.level === "beginner",
      });
  const ranked = rankWeb(
    result.issues,
    options.now ?? Date.now(),
    options.preferences,
  ).filter((r) => !query.level || r.difficulty === query.level);
  if (query.sort === "recent")
    ranked.sort(
      (a, b) =>
        Date.parse(b.issue.updatedAt) - Date.parse(a.issue.updatedAt) ||
        a.issue.id - b.issue.id,
    );
  if (query.sort === "suitability")
    ranked.sort((a, b) => b.suitability - a.suitability);
  return { rows: ranked.slice(0, 12), partial: result.partial };
}
export async function serveDiscovery(
  request: Request,
  repository?: string,
  preferences?: Preferences & { unassignedOnly?: boolean },
): Promise<Response> {
  const url = new URL(request.url);
  let query;
  try {
    query = readSearch(url);
    if (repository) repoName.parse(repository);
  } catch {
    return Response.json(
      { error: "Check the search filters or repository name." },
      { status: 400 },
    );
  }
  try {
    const data = await discoverWeb(query, {
      ...(repository ? { repository } : {}),
      ...(preferences ? { preferences } : {}),
    });
    if (query.format) {
      const csv = query.format === "csv";
      return new Response(csv ? exportCsv(data.rows) : exportJson(data.rows), {
        headers: {
          "content-type": csv
            ? "text/csv; charset=utf-8"
            : "application/json; charset=utf-8",
          "content-disposition":
            'attachment; filename="issuecompass.' + query.format + '"',
          "cache-control": "private, no-store",
          "x-issuecompass-partial": String(data.partial),
        },
      });
    }
    return Response.json(data, {
      headers: { "cache-control": "private, no-store" },
    });
  } catch (error) {
    return upstreamError(error);
  }
}
export function upstreamError(error: unknown) {
  if (error instanceof GitHubError) {
    if (error.retryAt !== undefined)
      return Response.json(
        {
          error: "GitHub rate limit reached. Try again after the quota resets.",
          retryAt: new Date(error.retryAt).toISOString(),
        },
        {
          status: 429,
          headers: {
            "retry-after": String(
              Math.max(1, Math.ceil((error.retryAt - Date.now()) / 1000)),
            ),
          },
        },
      );
    if (error.status === 404)
      return Response.json(
        { error: "GitHub repository not found." },
        { status: 404 },
      );
  }
  return Response.json(
    { error: "GitHub could not return results. Please retry." },
    { status: 502 },
  );
}
