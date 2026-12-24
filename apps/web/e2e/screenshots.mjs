import { chromium } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const target = fileURLToPath(
  new URL("../../../docs/screenshots/", import.meta.url),
);
await mkdir(target, { recursive: true });
const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
    : {},
);
try {
  const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3124";
  const snapshot = process.env.VISUAL_SNAPSHOT
    ? JSON.parse(await readFile(process.env.VISUAL_SNAPSHOT, "utf8"))
    : null;
  const scenes = [
    ["loading-mobile", "/discover", 390, 844],
    ["discover-desktop", "/discover", 1440, 900],
    ["explore-laptop", "/explore?level=beginner", 1280, 800],
    [
      "repository-tablet",
      "/repositories?repo=" +
        encodeURIComponent(snapshot?.meta?.full_name ?? "vercel/next.js"),
      768,
      1024,
    ],
    ["discover-mobile", "/discover", 390, 844],
    ["navigation-mobile", "/discover", 390, 844],
    ["bookmarks-mobile", "/bookmarks", 390, 844],
    ["preferences-desktop", "/preferences", 1440, 900],
    ["account-laptop", "/account", 1280, 800],
    ["empty-tablet", "/explore?q=issuecompass-no-results-87261", 768, 1024],
    [
      "error-mobile",
      "/repositories?repo=does-not-exist-8726%2Fno-such-repo",
      390,
      844,
    ],
  ];
  for (const [name, path, width, height] of scenes) {
    const page = await browser.newPage({ viewport: { width, height } });
    if (snapshot) {
      if (
        name.startsWith("discover") ||
        name.startsWith("explore") ||
        name.startsWith("empty") ||
        name === "navigation-mobile"
      )
        await page.route("**/api/recommendations*", (route) =>
          route.fulfill({
            json: {
              rows: name.startsWith("discover")
                ? snapshot.discover
                : name.startsWith("explore")
                  ? snapshot.explore
                  : [],
              partial: false,
            },
          }),
        );
      if (name.startsWith("repository"))
        await page.route("**/api/repositories/**", (route) =>
          route.fulfill({
            json: route.request().url().endsWith("/issues")
              ? { rows: snapshot.repository, partial: false }
              : snapshot.meta,
          }),
        );
    }
    let release;
    if (name === "loading-mobile") {
      const hold = new Promise((resolve) => {
        release = resolve;
      });
      await page.route("**/api/recommendations*", async (route) => {
        await hold;
        await route
          .fulfill({ json: { rows: [], partial: false } })
          .catch(() => {});
      });
    }
    await page.goto(base + path);
    await page.locator("h1").waitFor();
    await page.locator(".loader").waitFor({
      state: name === "loading-mobile" ? "visible" : "hidden",
      timeout: 30_000,
    });
    if (name === "navigation-mobile")
      await page
        .getByRole("navigation", { name: "Workspace" })
        .getByRole("link", { name: "Explore" })
        .focus();
    if (name === "discover-desktop")
      await page
        .locator(".issue summary")
        .first()
        .click({ timeout: 9000 })
        .catch(() => {});
    if (
      (await page.evaluate(() => document.documentElement.scrollWidth)) > width
    )
      throw Error("Horizontal overflow: " + name);
    await page.screenshot({
      path: target + name + ".png",
      animations: "disabled",
    });
    console.log(
      name,
      await page.locator(".issue").count(),
      (await page.locator("main h3").allTextContents()).join("|"),
    );
    release?.();
    await page.close();
  }
} finally {
  await browser.close();
}
