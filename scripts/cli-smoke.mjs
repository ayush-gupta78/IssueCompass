import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const tmp = mkdtempSync(join(tmpdir(), "issuecompass-package-"));
const cli = fileURLToPath(new URL("../apps/cli/", import.meta.url));
const fixture = fileURLToPath(
  new URL("./github-ci-fixture.mjs", import.meta.url),
);
const env = { ...process.env };
for (const key of Object.keys(env))
  if (/^npm_(config|lifecycle)_/i.test(key)) delete env[key];
delete env.GITHUB_TOKEN;
delete env.GH_TOKEN;
const exec = (exe, args, cwd = tmp, extra = {}) => {
  const r = spawnSync(exe, args, {
    cwd,
    env: { ...env, ...extra },
    encoding: "utf8",
    timeout: 35_000,
  });
  if (r.error) throw r.error;
  return r;
};
const ok = (r) => {
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};
const packageInfo = JSON.parse(readFileSync(join(cli, "package.json"), "utf8"));
ok(exec("npm", ["pack", "--pack-destination", tmp], cli));
const tarball = join(tmp, `${packageInfo.name}-${packageInfo.version}.tgz`);
const files = ok(exec("tar", ["-tzf", tarball]))
  .trim()
  .split("\n")
  .map((s) => s.replace(/^package\//, ""));
assert.deepEqual(files.sort(), [
  "LICENSE",
  "README.md",
  "dist/index.js",
  "package.json",
]);
console.log("Tarball:", tarball);
const unpack = (name) => ok(exec("tar", ["-xOf", tarball, "package/" + name]));
const metadata = JSON.parse(unpack("package.json"));
assert.equal(metadata.name, "issuecompass");
assert.equal(metadata.license, "MIT");
assert.equal(metadata.bin.issuecompass, "dist/index.js");
assert.equal(metadata.engines.node, ">=24");
assert.ok(metadata.repository.url);
assert.match(unpack("dist/index.js"), /^#!\/usr\/bin\/env node/);
for (const name of files)
  assert.doesNotMatch(
    unpack(name),
    /github_pat_[a-zA-Z0-9_]{25,}|gh[pousr]_[a-zA-Z0-9]{25,}|BEGIN (?:[A-Z]+ )?PRIVATE KEY/,
  );
ok(
  exec("npm", [
    "--prefix",
    tmp,
    "install",
    "--ignore-scripts",
    "--no-audit",
    "--no-fund",
    tarball,
  ]),
);
const bin = join(tmp, "node_modules", ".bin", "issuecompass");
const command = (args, extra = {}) =>
  exec(bin, args, tmp, {
    NODE_OPTIONS: "--import " + pathToFileURL(fixture).href,
    ...extra,
  });
assert.equal(ok(command(["--version"])).trim(), metadata.version);
assert.match(ok(command(["--help"])), /discover/);
for (const args of [
  ["discover", "--language", "rust"],
  ["repo", "vercel/next.js"],
  ["discover", "--topic", "cybersecurity"],
  ["discover", "--level", "beginner"],
  ["recommend", "--language", "python"],
])
  assert.match(
    ok(command([...args, "--anonymous"])),
    /https:\/\/github.com\//,
    args.join(" "),
  );
const rows = JSON.parse(
  ok(command(["discover", "--anonymous", "--format", "json"])),
);
assert.ok(rows.length > 0);
ok(
  command([
    "discover",
    "--anonymous",
    "--format",
    "csv",
    "--output",
    "results.csv",
  ]),
);
const csv = readFileSync(join(tmp, "results.csv"), "utf8");
assert.match(csv, /^id,repository,title/);
assert.ok(csv.includes(rows[0].issue.url));
assert.notEqual(
  command([
    "discover",
    "--anonymous",
    "--format",
    "csv",
    "--output",
    "results.csv",
  ]).status,
  0,
);
assert.notEqual(command(["discover", "--level", "invalid"]).status, 0);
assert.match(
  ok(
    command(["auth", "status"], {
      PATH: "/usr/bin:/bin",
      GITHUB_TOKEN: "controlled-test-token",
    }),
  ),
  /via GITHUB_TOKEN/,
);
assert.ok(
  JSON.parse(
    ok(
      command(["discover", "--format", "json"], {
        GITHUB_TOKEN: "controlled-test-token",
        EXPECT_AUTH: "1",
      }),
    ),
  ).length,
);
console.log(
  "All eight required commands passed with deterministic GitHub transport; installed executable, auth header, exports and exit codes verified.",
);
if (process.argv.includes("--live")) {
  const live = exec(bin, [
    "repo",
    "vercel/next.js",
    "--anonymous",
    "--limit",
    "3",
    "--format",
    "json",
  ]);
  assert.ok(JSON.parse(ok(live)).length > 0);
  console.log("Live anonymous repository returned real issues.");
}
