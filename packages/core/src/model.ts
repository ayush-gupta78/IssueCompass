export type Difficulty = "beginner" | "intermediate" | "advanced" | "unknown";
export interface Issue {
  id: number;
  number: number;
  title: string;
  description: string | null;
  repository: string;
  owner: string;
  repositoryName: string;
  language: string | null;
  repositoryUrl: string;
  topics: string[];
  labels: string[];
  createdAt: string;
  updatedAt: string;
  comments: number;
  assignee: string | null;
  url: string;
  state: "open" | "closed";
}
export interface IssueFilters {
  language?: string;
  repository?: string;
  organization?: string;
  labels?: string[];
  keyword?: string;
  topic?: string;
  createdSince?: string;
  updatedSince?: string;
  assignment?: "assigned" | "unassigned";
}
export interface Preferences {
  languages?: readonly string[];
  interests?: readonly string[];
}
export const fold = (s: string) => s.trim().toLowerCase();
export const labelKey = (s: string) => fold(s).replace(/[\s_-]+/g, " ");
export function matches(issue: Issue, f: IssueFilters): boolean {
  return (
    (!f.language || fold(issue.language ?? "") === fold(f.language)) &&
    (!f.repository || fold(issue.repository) === fold(f.repository)) &&
    (!f.organization || fold(issue.owner) === fold(f.organization)) &&
    (!f.labels ||
      f.labels.every((label) =>
        issue.labels.some((l) => labelKey(l) === labelKey(label)),
      )) &&
    (!f.keyword ||
      fold(issue.title + " " + (issue.description ?? "")).includes(
        fold(f.keyword),
      )) &&
    (!f.topic ||
      issue.topics.some((t) => labelKey(t) === labelKey(f.topic!))) &&
    (!f.createdSince ||
      Date.parse(issue.createdAt) >= Date.parse(f.createdSince)) &&
    (!f.updatedSince ||
      Date.parse(issue.updatedAt) >= Date.parse(f.updatedSince)) &&
    (!f.assignment ||
      (f.assignment === "assigned") === (issue.assignee !== null))
  );
}
