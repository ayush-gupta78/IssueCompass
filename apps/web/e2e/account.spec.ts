import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { openDatabase } from "@issuecompass/database";
const sample = {
  issueId: 123456,
  title: "Saved issue integration fixture",
  repository: "o/r",
  url: "https://github.com/o/r/issues/4",
  snapshot: {
    labels: ["docs"],
    language: "Rust",
    difficulty: "beginner",
    suitability: 75,
  },
};
test("anonymous account API denies access", async ({ request }) => {
  const r = await request.get("/api/bookmarks");
  expect(r.status()).toBe(401);
});
test("actual Auth.js session gates private routes and persists preferences and bookmarks", async ({
  page,
  context,
  baseURL,
}) => {
  const uri = process.env.TEST_DATABASE_URL;
  test.skip(
    !uri,
    "Requires local migration and Auth.js configuration (not live OAuth).",
  );
  if (!uri || !baseURL) throw Error("test database or base URL missing");
  const pool = openDatabase(uri),
    id = randomUUID(),
    token = randomUUID(),
    other = randomUUID();
  try {
    await pool.query("insert into users (id,name) values ($1,$2),($3,$4)", [
      id,
      "Integration User",
      other,
      "Other User",
    ]);
    await pool.query(
      `insert into sessions ("sessionToken","userId",expires) values ($1,$2,now()+interval '20 minutes')`,
      [token, id],
    );
    await context.addCookies([
      {
        name: "authjs.session-token",
        value: token,
        url: baseURL,
        httpOnly: true,
      },
    ]);
    await page.goto("/account");
    await expect(
      page.getByRole("heading", { name: "Signed in as Integration User" }),
    ).toBeVisible();
    await page.goto("/preferences");
    await page
      .getByRole("textbox", { name: "Preferred languages" })
      .fill("Rust, Python");
    await page.getByRole("button", { name: "Save preferences" }).click();
    await expect(page.getByText("Preferences saved.")).toBeVisible();
    if (process.env.CAPTURE_ACCOUNT)
      await page.screenshot({
        path: process.env.CAPTURE_ACCOUNT + "/preferences-signed-in.png",
      });
    await page.reload();
    await expect(
      page.getByRole("textbox", { name: "Preferred languages" }),
    ).toHaveValue("Rust, Python");
    const posted = await context.request.post("/api/bookmarks", {
      headers: { origin: baseURL },
      data: sample,
    });
    expect(posted.status()).toBe(201);
    await page.goto("/bookmarks");
    await expect(page.getByRole("link", { name: sample.title })).toBeVisible();
    if (process.env.CAPTURE_ACCOUNT)
      await page.screenshot({
        path: process.env.CAPTURE_ACCOUNT + "/bookmarks-signed-in.png",
      });
    await page
      .getByRole("button", { name: "Remove bookmark: " + sample.title })
      .click();
    await expect(page.getByText("No bookmarks yet")).toBeVisible();
    await page.goto("/account");
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(
      page.getByRole("heading", { name: "You are signed out" }),
    ).toBeVisible();
    expect((await context.request.get("/api/bookmarks")).status()).toBe(401);
  } finally {
    await pool.query("delete from users where id = $1 or id = $2", [id, other]);
    await pool.end();
  }
});
