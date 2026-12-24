import { afterAll, expect, test } from "vitest";
import { randomUUID } from "node:crypto";
import { accountRequest } from "../apps/web/src/lib/account-api.js";
import {
  accountStore,
  database,
  openDatabase,
  schema,
} from "../packages/database/dist/index.js";
const origin = "http://localhost:3125",
  a = randomUUID(),
  b = randomUUID();
const conn = process.env.TEST_DATABASE_URL;
const pool = conn ? openDatabase(conn) : undefined;
const db = pool ? database(pool) : undefined;
const store = db ? accountStore(db) : undefined;
const pref = {
  languages: ["Rust"],
  interests: ["Security"],
  experience: "beginner",
  unassignedOnly: true,
};
const sample = {
  issueId: 42,
  title: "Realistic issue fixture",
  url: "https://github.com/o/r/issues/1",
  repository: "o/r",
  snapshot: {
    labels: ["docs"],
    language: "Rust",
    difficulty: "beginner",
    suitability: 80,
  },
};
const req = (method: string, kind: string, input?: unknown, site = origin) =>
  new Request(origin + "/api/" + kind, {
    method,
    headers: { origin: site, "content-type": "application/json" },
    ...(input ? { body: JSON.stringify(input) } : {}),
  });
afterAll(async () => {
  if (pool)
    await pool.query("delete from users where id = $1 or id = $2", [a, b]);
  await pool?.end();
});
test("anonymous requests cannot reach the storage layer", async () => {
  for (const method of ["GET", "PUT", "POST", "DELETE"])
    expect(
      (
        await accountRequest(
          req(method, "preferences"),
          "preferences",
          undefined,
          undefined,
        )
      ).status,
    ).toBe(401);
});
test.skipIf(!conn)(
  "PostgreSQL bookmark create, deduplication, list and delete remain owner-scoped",
  async () => {
    if (!db || !store) throw Error("test PostgreSQL required");
    await db.insert(schema.users).values([{ id: a }, { id: b }]);
    const created = await accountRequest(
      req("POST", "bookmarks", sample),
      "bookmarks",
      a,
      store,
    );
    expect(created.status).toBe(201);
    const { id } = await created.json();
    expect(
      (
        await accountRequest(
          req("POST", "bookmarks", sample),
          "bookmarks",
          a,
          store,
        )
      ).status,
    ).toBe(201);
    expect(
      await (
        await accountRequest(req("GET", "bookmarks"), "bookmarks", b, store)
      ).json(),
    ).toEqual([]);
    expect(
      (
        await accountRequest(
          req("DELETE", "bookmarks"),
          "bookmarks",
          b,
          store,
          id,
        )
      ).status,
    ).toBe(404);
    expect(
      await (
        await accountRequest(req("GET", "bookmarks"), "bookmarks", a, store)
      ).json(),
    ).toMatchObject([{ issueId: 42, snapshot: sample.snapshot }]);
    expect(
      (
        await accountRequest(
          req("DELETE", "bookmarks"),
          "bookmarks",
          a,
          store,
          id,
        )
      ).status,
    ).toBe(204);
    expect(
      await (
        await accountRequest(req("GET", "bookmarks"), "bookmarks", a, store)
      ).json(),
    ).toEqual([]);
  },
);
test.skipIf(!conn)(
  "PostgreSQL preference persistence rejects cross-origin writes and extra owner fields",
  async () => {
    if (!db || !store) throw Error("test PostgreSQL required");
    await db
      .insert(schema.users)
      .values([{ id: a }, { id: b }])
      .onConflictDoNothing();
    expect(
      (
        await accountRequest(
          req("PUT", "preferences", pref, "https://wrong.example"),
          "preferences",
          a,
          store,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await accountRequest(
          req("PUT", "preferences", { ...pref, userId: b }),
          "preferences",
          a,
          store,
        )
      ).status,
    ).toBe(400);
    const updated = await accountRequest(
      req("PUT", "preferences", pref),
      "preferences",
      a,
      store,
    );
    expect(updated.status).toBe(200);
    expect(
      await (
        await accountRequest(req("GET", "preferences"), "preferences", a, store)
      ).json(),
    ).toEqual(pref);
    expect(
      await (
        await accountRequest(req("GET", "preferences"), "preferences", b, store)
      ).json(),
    ).toBeNull();
  },
);
