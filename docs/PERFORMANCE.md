# Local performance evidence

Five fresh Chromium page contexts, 1440 × 900, against the production server on loopback. The browser intercepted only `/api/recommendations` with an empty response to measure the app shell without GitHub timing. Command: from `apps/web`, run `PLAYWRIGHT_BASE_URL=<origin> PLAYWRIGHT_CHROMIUM_EXECUTABLE=/usr/bin/chromium node e2e/measure.mjs`.

- Median TTFB 19.8 ms (range 17.4–168 ms), median measured shell LCP 96 ms (range 84–244 ms), and CLS 0 in the observed window.
- Six script requests, 148,255 bytes of encoded JavaScript response bodies, and one discovery fetch per load. No search call while typing was independently verified in Playwright.
- A live search scoped to `vercel/next.js` returned 12 results: first measured request 788 ms, immediate repeat 8 ms on the same process (single pair, not a benchmark). Bounded ETag/TTL and same-request coalescing are covered by regression tests. Cache lives only within a process.
- The database lookup paths are indexed by primary/unique keys for session tokens and user preferences; bookmarks use a user/issue unique index and a bounded list. No production-size database dataset or fleet measurements were available.

No Lighthouse executable was available. These are local measurements, not field Core Web Vitals or a Vercel performance claim.
