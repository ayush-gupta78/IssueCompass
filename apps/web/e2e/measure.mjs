import { chromium } from "@playwright/test";
const base = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3124";
const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
    : {},
);
try {
  const samples = [];
  for (let i = 0; i < 5; i++) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    await page.addInitScript(() => {
      window.metrics = { cls: 0, lcp: 0 };
      for (const type of ["layout-shift", "largest-contentful-paint"])
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries())
            if (type === "layout-shift") {
              if (!entry.hadRecentInput) window.metrics.cls += entry.value;
            } else window.metrics.lcp = entry.startTime;
        }).observe({ type, buffered: true });
    });
    await page.route("**/api/recommendations*", (route) =>
      route.fulfill({ json: { rows: [], partial: false } }),
    );
    await page.goto(base + "/discover");
    await page.getByText("No matching issues").waitFor();
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    samples.push(
      await page.evaluate(() => {
        const n = performance.getEntriesByType("navigation")[0];
        const resources = performance.getEntriesByType("resource");
        const js = resources.filter((r) => r.initiatorType === "script");
        return {
          ttfb: n.responseStart,
          lcp: window.metrics.lcp,
          cls: window.metrics.cls,
          jsTransfer: js.reduce((n, r) => n + r.encodedBodySize, 0),
          jsRequests: js.length,
          discoveryRequests: resources.filter((r) =>
            r.name.includes("/api/recommendations"),
          ).length,
        };
      }),
    );
    await page.close();
  }
  const median = (k) => samples.map((s) => s[k]).sort((a, b) => a - b)[2];
  console.log(
    JSON.stringify(
      {
        samples,
        median: Object.fromEntries(
          Object.keys(samples[0]).map((k) => [k, median(k)]),
        ),
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}
