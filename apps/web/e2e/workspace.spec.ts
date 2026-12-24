import { expect, test } from "@playwright/test";
test("explore keyboard shortcut, explicit submit and empty state at mobile width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let calls = 0;
  await page.route("**/api/recommendations*", async (route) => {
    calls++;
    await route.fulfill({ json: { rows: [], partial: false } });
  });
  await page.goto("/discover");
  await expect(page.getByText("No matching issues")).toBeVisible();
  await page
    .getByRole("navigation", { name: "Workspace" })
    .getByRole("link", { name: "Explore" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Explore", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("No matching issues")).toBeVisible();
  await page.keyboard.press("/");
  const input = page.getByRole("textbox", { name: "Search issues" });
  await expect(input).toBeFocused();
  const before = calls;
  await input.fill("parser");
  expect(calls).toBe(before);
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/q=parser/);
  await expect(page.getByText("No matching issues")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
test("rate-limit error and retry reach a successful empty state", async ({
  page,
}) => {
  let calls = 0;
  await page.route("**/api/recommendations*", async (route) => {
    calls++;
    await route.fulfill(
      calls === 1
        ? { status: 429, json: { error: "GitHub rate limit reached" } }
        : { json: { rows: [], partial: false } },
    );
  });
  await page.goto("/discover");
  await expect(
    page.getByRole("alert").filter({ hasText: "Could not load issues" }),
  ).toContainText("GitHub rate limit reached");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("No matching issues")).toBeVisible();
});
