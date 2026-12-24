import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
test("the workspace root is private", () => {
  expect(JSON.parse(readFileSync("package.json", "utf8"))).toHaveProperty(
    "private",
    true,
  );
});
