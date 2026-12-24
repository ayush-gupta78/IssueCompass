import { expect, test } from "vitest";
import { recommend, score } from "../packages/core/src/ranking.js";
import type { Issue } from "../packages/core/src/model.js";
const now = Date.parse("2025-02-01T00:00:00Z");
const issue: Issue = {
  id: 1,
  number: 1,
  title: "Improve parser",
  description: null,
  repository: "o/r",
  repositoryName: "r",
  owner: "o",
  repositoryUrl: "https://github.com/o/r",
  language: "Rust",
  topics: ["security"],
  labels: [],
  createdAt: "2024-01-01T00:00:00Z",
  updatedAt: "2024-01-02T00:00:00Z",
  comments: 5,
  assignee: "dev",
  url: "https://github.com/o/r/issues/1",
  state: "open",
};
test("missing evidence is not beginner difficulty or personalized fit", () =>
  expect(score(issue, now)).toMatchObject({
    difficulty: "unknown",
    fit: null,
    suitability: 0,
  }));
test("aliases score a category once; explicit difficulty overrides beginner signals", () => {
  const r = score(
    {
      ...issue,
      labels: [
        "good-first-issue",
        "good first issue",
        "difficulty: advanced",
        "blocked",
      ],
    },
    now,
  );
  expect(r).toMatchObject({ difficulty: "advanced", suitability: 0 });
  expect(r.evidence.filter((e) => e.points !== 0).map((e) => e.points)).toEqual(
    [25, -25],
  );
});
test("all positive rules reach 100 and fitting preferences produce fit of 100", () => {
  expect(
    score(
      {
        ...issue,
        labels: ["good first issue", "first timers only", "help wanted"],
        description:
          "Steps to reproduce\n1. Open the parser on an empty input.\n2. Observe the unexpected error message.",
        updatedAt: "2025-02-01T00:00:00Z",
        comments: 0,
        assignee: null,
      },
      now,
      { languages: ["rust"], interests: ["security"] },
    ),
  ).toMatchObject({ difficulty: "beginner", suitability: 100, fit: 100 });
});
test("personalized fit follows the exact formula", () =>
  expect(
    score({ ...issue, labels: ["help wanted"] }, now, {
      languages: ["rust"],
      interests: ["security"],
    }).fit,
  ).toBe(56));
test("stable ties do not depend on candidate order", () =>
  expect(
    recommend([{ ...issue, id: 2 }, issue], now).map((r) => r.issue.id),
  ).toEqual([1, 2]));

test("recency and discussion thresholds are inclusive", () => {
  const candidate = {
    ...issue,
    updatedAt: "2025-01-02T00:00:00Z",
    comments: 3,
  };
  expect(score(candidate, now).suitability).toBe(15);
  expect(score(candidate, now + 1).suitability).toBe(5);
  expect(
    score(candidate, now, {}, { limitedComments: 2, freshDays: 29 })
      .suitability,
  ).toBe(0);
});
test("labels that explicitly disagree produce unknown difficulty", () =>
  expect(
    score({ ...issue, labels: ["difficulty: easy", "difficulty: hard"] }, now),
  ).toMatchObject({
    difficulty: "unknown",
    confidence: "low",
    repositoryDifficulty: ["beginner", "advanced"],
  }));

test.each([
  ["good first issue", 25],
  ["first timers only", 20],
  ["help wanted", 15],
  ["help-wanted", 15],
] as const)("applies the configured weight of %s", (label, points) => {
  expect(score({ ...issue, labels: [label] }, now).suitability).toBe(points);
});
test("clear description, structure, and assignment are independent signals", () => {
  const candidate = {
    ...issue,
    assignee: null,
    description:
      "Steps to reproduce\n1. Open the parser on an empty input.\n2. Observe the unexpected error message.",
  };
  const evidence = score(candidate, now).evidence;
  expect(
    evidence
      .filter((e) => e.status === "applied")
      .map((e) => [e.rule, e.points]),
  ).toEqual([
    ["description", 10],
    ["unassigned", 10],
    ["structured", 5],
  ]);
});
