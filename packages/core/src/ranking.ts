import { fold, labelKey } from "./model.js";
import type { Difficulty, Issue, Preferences } from "./model.js";
export const defaultWeights = {
  goodFirst: 25,
  firstTimers: 20,
  helpWanted: 15,
  description: 10,
  unassigned: 10,
  fresh: 10,
  limited: 5,
  structured: 5,
  blocking: -25,
};
type Rule = keyof typeof defaultWeights;
export type ScoringConfig = {
  weights?: Partial<Record<Rule, number>>;
  descriptionChars?: number;
  freshDays?: number;
  limitedComments?: number;
  advancedComments?: number;
};
export interface Evidence {
  rule: Rule;
  points: number;
  status: "applied" | "absent" | "missing";
  explanation: string;
}
export interface Recommendation {
  issue: Issue;
  suitability: number;
  fit: number | null;
  difficulty: Difficulty;
  repositoryDifficulty: Difficulty[];
  confidence: "low" | "medium" | "high";
  difficultyExplanation: string;
  fitComponents: {
    language: number;
    interest: number;
    freshness: number;
  } | null;
  evidence: Evidence[];
}
const aliases = {
  goodFirst: ["good first issue", "good first bug", "good first task"],
  firstTimers: ["first timers only", "first timer only", "first timers"],
  helpWanted: ["help wanted", "help needed", "contributions welcome"],
  blocking: [
    "blocked",
    "blocking",
    "invalid",
    "wontfix",
    "won’t fix",
    "duplicate",
    "not planned",
    "unsuitable",
    "do not work on",
  ],
};
const tier: Record<Exclude<Difficulty, "unknown">, string[]> = {
  beginner: ["beginner", "easy", "difficulty beginner", "difficulty easy"],
  intermediate: [
    "intermediate",
    "medium",
    "difficulty intermediate",
    "difficulty medium",
  ],
  advanced: ["advanced", "hard", "difficulty advanced", "difficulty hard"],
};
const key = (v: string) => labelKey(v.replace(/[:/]/g, " "));
const clamp = (n: number) => Math.max(0, Math.min(100, n));
export function score(
  issue: Issue,
  now: number,
  preferences?: Preferences,
  config: ScoringConfig = {},
): Recommendation {
  const labels = new Set(issue.labels.map(key));
  const has = (values: string[]) => values.some((x) => labels.has(key(x)));
  const weights = { ...defaultWeights, ...config.weights };
  const description =
    issue.description?.replace(/<!--[\s\S]*?-->/g, "").trim() ?? "";
  const freshDays = config.freshDays ?? 30,
    age = Math.max(0, (now - Date.parse(issue.updatedAt)) / 86_400_000);
  const beginner = has(aliases.goodFirst) || has(aliases.firstTimers),
    blocked = has(aliases.blocking);
  const structured =
    /\b(steps? to reproduce|reproduction steps|acceptance criteria|how to reproduce)\b[\s\S]{12,}/i.test(
      description,
    );
  const signals: [Rule, boolean | null, string][] = [
    ["goodFirst", has(aliases.goodFirst), "Good first issue label"],
    ["firstTimers", has(aliases.firstTimers), "First timers only label"],
    ["helpWanted", has(aliases.helpWanted), "Help wanted label"],
    [
      "description",
      description
        ? description.length >= (config.descriptionChars ?? 60)
        : null,
      "Substantial issue description",
    ],
    ["unassigned", issue.assignee === null, "No assignee"],
    ["fresh", age <= freshDays, `Updated within ${freshDays} days`],
    [
      "limited",
      issue.comments <= (config.limitedComments ?? 3),
      "Limited discussion",
    ],
    [
      "structured",
      description ? structured : null,
      "Reproduction steps or acceptance criteria",
    ],
    ["blocking", blocked, "Blocking or unsuitable label"],
  ];
  const evidence: Evidence[] = signals.map(([rule, active, text]) => ({
    rule,
    points: active ? weights[rule] : 0,
    status: active === null ? "missing" : active ? "applied" : "absent",
    explanation:
      active === null
        ? text + ": description unavailable"
        : active
          ? text
          : text + ": not observed",
  }));
  const max = Object.values(weights).reduce((a, b) => a + Math.max(0, b), 0);
  const suitability =
    max > 0
      ? Math.round(
          clamp((evidence.reduce((a, e) => a + e.points, 0) * 100) / max),
        )
      : 0;
  const repositoryDifficulty = (
    Object.keys(tier) as (keyof typeof tier)[]
  ).filter((t) => has(tier[t]));
  const task = issue.title + " " + description;
  const complex =
    /\b(refactor|architecture|migration|concurrency|race condition|breaking change)\b/i.test(
      task,
    ) || issue.comments >= (config.advancedComments ?? 25);
  const narrow = /\b(typo|documentation|dead link|spelling)\b/i.test(
    issue.title,
  );
  let difficulty: Difficulty = "unknown",
    difficultyExplanation = "Insufficient difficulty evidence",
    confidence: Recommendation["confidence"] = "low";
  if (repositoryDifficulty.length > 1) {
    difficultyExplanation = "Conflicting repository difficulty labels";
  } else if (repositoryDifficulty.length === 1) {
    difficulty = repositoryDifficulty[0]!;
    const conflict =
      (difficulty === "beginner" && (complex || blocked)) ||
      (difficulty === "advanced" && beginner);
    confidence = conflict ? "medium" : "high";
    difficultyExplanation =
      "Explicit repository difficulty label" +
      (conflict ? " conflicts with other evidence" : "");
    if (difficulty === "beginner" && (complex || blocked)) {
      difficulty = "unknown";
      confidence = "low";
    }
  } else if (complex) {
    difficulty = "advanced";
    confidence = beginner ? "low" : "medium";
    difficultyExplanation = beginner
      ? "Complexity evidence conflicts with beginner labels"
      : "Complex task indicators or extensive discussion";
  } else if (!blocked && (beginner || (narrow && structured))) {
    difficulty = "beginner";
    confidence = beginner && structured ? "high" : "medium";
    difficultyExplanation = beginner
      ? "Recognized beginner label"
      : "Narrow task with structured instructions";
  } else if (!blocked && structured) {
    difficulty = "intermediate";
    confidence = "medium";
    difficultyExplanation =
      "Structured task without beginner or advanced evidence";
  }
  const languages = preferences?.languages?.map(fold).filter(Boolean) ?? [],
    interests = preferences?.interests?.map(key).filter(Boolean) ?? [];
  const terms = new Set([...labels, ...issue.topics.map(key)]);
  const freshness = clamp(100 * (1 - age / Math.max(1, freshDays)));
  const fitComponents =
    languages.length || interests.length
      ? {
          language: languages.includes(fold(issue.language ?? "")) ? 100 : 0,
          interest: interests.some((i) => terms.has(i)) ? 100 : 0,
          freshness,
        }
      : null;
  const fit = fitComponents
    ? Math.round(
        100 *
          (0.4 * suitability +
            0.3 * fitComponents.language +
            0.2 * fitComponents.interest +
            0.1 * fitComponents.freshness),
      ) / 100
    : null;
  return {
    issue,
    suitability,
    fit,
    difficulty,
    repositoryDifficulty,
    confidence,
    difficultyExplanation,
    fitComponents,
    evidence,
  };
}
export function recommend(
  issues: readonly Issue[],
  now: number,
  preferences?: Preferences,
  config?: ScoringConfig,
): Recommendation[] {
  return issues
    .map((i) => score(i, now, preferences, config))
    .sort(
      (a, b) =>
        (b.fit ?? b.suitability) - (a.fit ?? a.suitability) ||
        b.suitability - a.suitability ||
        Date.parse(b.issue.updatedAt) - Date.parse(a.issue.updatedAt) ||
        a.issue.id - b.issue.id,
    );
}
