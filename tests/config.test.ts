import { expect, test } from "vitest";
import { readAuthConfig } from "../apps/web/src/lib/config.js";
const config = {
  DATABASE_URL: "postgresql://localhost/example",
  AUTH_URL: "http://localhost:3000",
  AUTH_SECRET: "a".repeat(32),
  AUTH_GITHUB_ID: "local-id",
  AUTH_GITHUB_SECRET: "local-secret",
};
test("public mode, validated OAuth origin and sanitized configuration errors", () => {
  expect(readAuthConfig({})).toEqual({ status: "disabled" });
  expect(readAuthConfig(config)).toMatchObject({
    status: "ready",
    origin: "http://localhost:3000",
  });
  for (const AUTH_URL of [
    "http://example.org",
    "https://example.org/app",
    "https://u:p@example.org",
    "malformed",
  ])
    expect(readAuthConfig({ ...config, AUTH_URL })).toEqual({
      status: "invalid",
      fields: ["AUTH_URL"],
    });
  expect(
    readAuthConfig({ ...config, AUTH_SECRET: "private-bad-value" }),
  ).toEqual({ status: "invalid", fields: ["AUTH_SECRET"] });
});
