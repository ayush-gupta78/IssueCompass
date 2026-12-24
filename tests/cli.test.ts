import { expect, test } from "vitest";
import { detectAuth, createProgram } from "../apps/cli/src/cli.js";
import { csvEscape } from "../packages/core/src/export.js";
test("environment auth wins over GitHub CLI", () =>
  expect(
    detectAuth({ GITHUB_TOKEN: " env " }, () => {
      throw Error("should not call");
    }),
  ).toEqual({ source: "GITHUB_TOKEN", token: "env" }));
test("GitHub CLI credentials and anonymous fallback", () => {
  expect(detectAuth({}, () => "gh-secret").source).toBe("gh");
  expect(detectAuth({}, () => undefined).source).toBe("anonymous");
});
test("CSV neutralizes spreadsheet formulas and escapes quotes", () => {
  expect(csvEscape(' =HYPERLINK("x")')).toBe(`"' =HYPERLINK(""x"")"`);
});
test("CLI rejects invalid option values before making a request", async () => {
  const output: string[] = [];
  const p = createProgram((p) =>
    p.exitOverride().configureOutput({ writeErr: (s) => output.push(s) }),
  );
  await expect(
    p.parseAsync(["discover", "--level", "easy"], { from: "user" }),
  ).rejects.toMatchObject({ exitCode: 1 });
  expect(output.join("")).toMatch(/invalid/i);
});
