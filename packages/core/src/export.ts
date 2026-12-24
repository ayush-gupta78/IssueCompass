import type { Recommendation } from "./ranking.js";
export function csvEscape(value: string | number | null): string {
  let s = String(value ?? "");
  if (typeof value === "string" && /^(?:[\t\r\n]|\s*[=+@-])/.test(s))
    s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
export function exportCsv(rows: readonly Recommendation[]): string {
  const fields = [
    "id",
    "repository",
    "title",
    "language",
    "difficulty",
    "suitability",
    "fit",
    "confidence",
    "updatedAt",
    "url",
    "explanation",
  ];
  return (
    [
      fields.join(","),
      ...rows.map((r) =>
        [
          r.issue.id,
          r.issue.repository,
          r.issue.title,
          r.issue.language,
          r.difficulty,
          r.suitability,
          r.fit,
          r.confidence,
          r.issue.updatedAt,
          r.issue.url,
          r.difficultyExplanation +
            "; " +
            r.evidence.map((e) => e.explanation).join("; "),
        ]
          .map(csvEscape)
          .join(","),
      ),
    ].join("\r\n") + "\r\n"
  );
}
export function exportJson(rows: readonly Recommendation[]): string {
  return JSON.stringify(rows, null, 2) + "\n";
}
