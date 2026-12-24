# IssueCompass design

## Reference research

Chromium captures (1440 × 900) were reviewed before implementation. Reference-only captures are in `/home/chaos/.hermes/cache/scratch/issuecompass-reference-qs1xij07/` (including `contact.png`); they are not distributed with the application.

| Reference                                                                                                   | Capture                         | What IssueCompass adapts                                                                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Linear](https://linear.app/) and [Linear search](https://linear.app/docs/search)                           | `linear.png`, `linear-docs.png` | Persistent low-contrast dark rail, compact app chrome, fine separator lines, quiet grouping of sidebar actions, prominent search and compact issue identifiers. Not the marketing hero or brand palette. |
| [GitHub Issues](https://github.com/vercel/next.js/issues)                                                   | `github.png`                    | Title first, issue ID and repository as secondary detail, labels inline, compact filters over a bordered row list, open-in-GitHub affordance.                                                            |
| [Vercel Geist](https://vercel.com/geist/button)                                                             | `vercel.png`                    | Consistent control heights, restrained borders and quiet secondary actions.                                                                                                                              |
| [Raycast](https://www.raycast.com/) and [keyboard shortcuts](https://manual.raycast.com/keyboard-shortcuts) | `raycast.png`                   | Visible shortcut hints and fast focus handoff to search; avoid binding while editing.                                                                                                                    |
| [shadcn/ui Button](https://ui.shadcn.com/docs/components/base/button)                                       | `shadcn.png`                    | Local variant-based primitives, restyled for this workspace.                                                                                                                                             |

## Design decisions

A 216px rail and flat main canvas at desktop; compact horizontal navigation below 820px. The canvas is #101315, rail #15191c, dividers #2a3135, main text #eef1ef, muted text #a4afb1 and a single mint accent #8cd6b4. Sans-serif text at 13–14px, monospace for reference IDs and shortcut hints; 26px workspace heading instead of a hero. Grid spacing uses 4/8/12/16/24px increments. Inputs and buttons have small corners, defined focus rings and visible labels or accessible names. Search submits explicitly; `/` or Ctrl/Command+K focuses it. Native disclosures keep evidence accessible with Enter/Space. The list swaps a full score column for a compact row treatment on mobile; navigation and filters wrap without horizontal overflow.

## Chromium verification

The first pass showed too much vertical space in expanded evidence and hid the Fit sublabel on mobile. The second pass uses a two-column evidence list where space permits, preserves the compact score/Fit label on mobile, and adjusts search and navigation focus rings. Checked document width at each viewport; no horizontal overflow in the captured states.

| Capture                                                         | Viewport and state                              |
| --------------------------------------------------------------- | ----------------------------------------------- |
| [Discover, expanded evidence](screenshots/discover-desktop.png) | 1440 × 900, public-data replay after refinement |
| [Discover, live](screenshots/discover-desktop-live.png)         | 1440 × 900, first pass against live GitHub      |
| [Explore, beginner](screenshots/explore-laptop.png)             | 1280 × 800, public-data replay                  |
| [Repository Explorer](screenshots/repository-tablet.png)        | 768 × 1024, public-data replay                  |
| [Discover, mobile](screenshots/discover-mobile.png)             | 390 × 844, public-data replay                   |
| [Discover, mobile live](screenshots/discover-mobile-live.png)   | 390 × 844, first pass against live GitHub       |
| [Bookmarks signed out](screenshots/bookmarks-mobile.png)        | 390 × 844                                       |
| [Bookmarks signed in](screenshots/bookmarks-signed-in.png)      | 1280 × 720, controlled local Auth.js session    |
| [Preferences signed out](screenshots/preferences-desktop.png)   | 1440 × 900                                      |
| [Preferences signed in](screenshots/preferences-signed-in.png)  | 1280 × 720, controlled local Auth.js session    |
| [Account](screenshots/account-laptop.png)                       | 1280 × 800, signed out                          |
| [Loading](screenshots/loading-mobile.png)                       | 390 × 844, held response in screenshot harness  |
| [Empty](screenshots/empty-tablet.png)                           | 768 × 1024, deterministic empty response        |
| [Rate-limit error](screenshots/error-mobile.png)                | 390 × 844, live upstream throttle               |

The public-data replay uses previously fetched GitHub issues at the browser test boundary, not a production fixture. Stage 2 repository verification was quota-limited. During Stage 3 the same production route returned 12 live Next.js issues, then those rows were replayed for the final tablet capture. Chromium checks covered search focus, no fetch while typing, explicit submission, mobile navigation, error recovery and authenticated persistence.

## Final refinements

Revisited Linear Search, GitHub Issues, Vercel Geist Button, and Raycast Keyboard Shortcuts in Chromium. Kept the existing sidebar and compact list, added the original compass favicon, stronger skip-link focus, readable loading placeholders, and a quota-reset time on throttled requests. See the [screenshot index](screenshots/README.md) for viewport and evidence provenance.
