# Test results

All runs below were executed in this repository's cloud dev container (Linux, Node 22, Chromium 1243 with
Playwright's iPhone 13 profile). **No WebKit (Safari) engine is available here**, so nothing below is a real
Safari run — see "Not tested".

## 2026-12-28 — Recipe scanner handoff

Unit **154 passed** (new: the scanner's copied schema.org Recipe — with "<" escaped and a "For the glaze:" section — is read exactly: 6 ingredients with section notes, steps, servings, times). E2E 30 passed + 1 static-only skipped; static **31 passed** (new: scanner copy on the clipboard → one tap → saved with yield 8 and the glaze section). The scanner page itself (Claude reading a photo) runs in claude.ai and was not run here.

## 2026-12-28 — Recipe from a photo

Unit **153 passed** (new: a made-up recipe card as Live Text copies it — lines broken at the card's edge, "1⁄2" with a fraction slash, unnumbered directions — gives name, servings, times, 6 ingredients with "Italian / sausage" and "marinara / sauce" rejoined, 7 house-style steps; joining rules keep one-line steps and "salt and pepper" separate). E2E 29 passed + 1 static-only skipped; static **30 passed** (new: photo text on the clipboard → one tap → saved with the photo note, no outside requests; nothing copied → how-to). **Not tested:** a real iPhone photo / Live Text.

## 2026-12-28 — Ordering: Mon/Wed/Fri are delivery days, ordered the day before

Unit 151 passed (next delivery you can still order for + due date for 0/1/2 days ahead, Sat → order Sun for Mon, Thursday's order is for Friday, schema 7 → 8 adds "order the day before"); E2E 27 passed + 1 static-only skipped (Tuesday: Today says "Order today for Wed's US Foods delivery", header shows due date; Thursday's order for Friday uses the weekend par; no Friday truck → order Sunday for Monday; 2 days ahead).

## 2026-12-28 — Ordering (US Foods, Mon/Wed/Fri)

| Suite | Result |
|---|---|
| Unit tests | ✅ **150 passed** (new: next order day incl. Sat → Mon; Friday is the weekend order; order back to par rounded up; Friday par; typed-over amount and reset; order text; place order saves history and clears overrides; order-guide CSV with quoted commas, tab-pasted rows, plain names; duplicate items skipped; schema 6 → 7 migration adds the list; workspace backup keeps it) |
| E2E server build | ✅ 27 passed, 1 skipped (static-only) — new: Today's order-day reminder → import a CSV → add an item with a Friday par → count (1.5 cases → order 3) → +1 → review → copy (exact text) → mark ordered → past orders → reminder gone, counts kept after reload; Friday uses the weekend par; turning Friday off moves the next order to Monday |
| E2E static build | ✅ **28 passed**; /stann/order is in the offline precache |

## 2026-12-19 — Monthly recap

| Suite | Result |
|---|---|
| Unit tests | ✅ **143 passed** (new: month bounds incl. leap February; Nov 2026 splits into 5 Sunday–Saturday weeks labelled rotation weeks 4,1,2,3,4; per-week and month totals; same dish written two ways merged; textures; add-ons; requests by item with who/how many; cancelled requests and other meals left out; other months left out) |
| E2E server build | ✅ 25 passed, 1 skipped (static-only) — new: count + requests → Reports → Monthly recap shows totals, dishes with texture, requests with who; Week 2 labelled and open; meal filter; month navigation; CSV content |
| E2E static build | ✅ **26 passed**; /stann/recap is in the offline precache |

Also fixed: the old Production link's redirect to Today was dropped about 1 time in 3 (router called before the page was ready); it now uses a plain page replace — 5/5 runs pass.

## 2026-12-13 — Serving mode

| Suite | Result |
|---|---|
| Unit tests | ✅ 140 passed |
| E2E server build | ✅ 23 passed, 1 skipped (static-only) — new: count + request → Serving mode shows total, per-entrée counts, texture chip, add-on, request; tick-off saved ("1 of 1 out"); wake lock requested, re-requested after the app is hidden, released on Done (wake lock is simulated — Chromium in CI has none); phone without wake lock gets the explanation |
| E2E static build | ✅ **24 passed**; /stann/serve is in the offline precache |

**Not tested:** a real iPhone actually staying awake.

## 2026-12-08 — Recipes typed the way a cook writes them

| Suite | Result |
|---|---|
| Unit tests | ✅ **140 passed** (new: the cook's own squash soup list — 16 lines incl. "3-4 Zucchini", "Half/Half 1/2 Gal", "Black pepper", "A dash of sage" — all read; unmeasured items don't scale; ranges scale; "BBQ sauce" keeps its capitals) |
| E2E server build | ✅ 21 passed, 1 skipped (static-only) — new: type that recipe in + New, save, see "to taste" / "a dash", 3–4 → 15–20 at 50 portions, edit and save again |
| E2E static build | ✅ **22 passed** |

## 2026-12-05 — Recipes for the menu, pizza ideas

| Suite | Result |
|---|---|
| Unit tests | ✅ **137 passed** (new: all 24 pizza ideas become valid, saveable, scalable cards with dough counted as wheat; readable steps; dish ↔ saved-recipe matching; search links) |
| E2E server build | ✅ 20 passed, 1 skipped (static-only) — new: Surprise me, filter, save an idea → opens as a recipe and the idea then links to it, no outside requests; menu finder lists this week's dishes with Google search links that open in a new tab; search box offers web search |
| E2E static build | ✅ **21 passed** |

Also fixed: "dough", "pie crust" and "pizza crust" now count as Wheat/Gluten in the allergen check for pasted and shared recipes.

## 2026-12-03 — Slide to move / delete prep tasks

| Suite | Result |
|---|---|
| Unit tests | ✅ **133 passed** (new: move tomorrow's task to today and it counts as made ahead; a later day's suggestion added to today is used up; delete + Undo restores the task in place, no duplicates) |
| E2E server build | ✅ 18 passed, 1 skipped (static-only) — new: real touch slides (CDP touch events) on the Prep tab (+ Today, slide → Today, slide → Delete → Undo, a tap still ticks) and on the Count screen's prep list |
| E2E static build | ✅ **19 passed** |

## 2026-12-02 — Production step removed

| Suite | Result |
|---|---|
| Unit tests | ✅ 130 passed |
| E2E server build | ✅ 16 passed, 1 skipped (static-only) — St. Ann flow now checks the step bar has 3 steps (no Production), "Prep →" after finishing a count, and that an old Production link lands on Today |
| E2E static build | ✅ **17 passed** |

## 2026-12-01 — Share a recipe page from Safari (free)

| Suite | Result |
|---|---|
| Unit tests | ✅ **129 passed** (new: a made-up page with schema.org Recipe data in an `@graph` next to a broken JSON block — name with entities, servings, ISO times, sections, "1-1/2 cups" as 1.5, house-style steps; plain-string / HTML / array instruction shapes; page-text fallback when there's no recipe data; link-only and junk told apart; "2 potpies (8 servings each)" = 16) |
| E2E server build | ✅ 15 passed, 1 skipped (static-only) — new: the page put on the clipboard → one tap on "📥 Add the shared recipe" → saved and opened with the check note, source link and split steps, **no request leaves the device**, still there after reload; only a link copied → the one-time setup help |
| E2E static build | ✅ **16 passed** |

**Not tested:** the iPhone Shortcut itself ("Get Contents of URL" → "Copy to Clipboard") and Safari's clipboard
prompt — no iPhone here. The e2e puts the page on the clipboard the way the Shortcut should. Also checked by hand
against one real recipe site's saved page (not committed): 16 servings, times, 1¾ cups carrots, 21 split steps.

**First real iPhone run (user):** the Shortcut worked end to end. The page arrived without its hidden recipe copy, so
the text reader was used: ingredients, servings, total time and steps were right, but the name came out "Skip to
content" (so the category was Entrée, not Soup) and the prep time was 0. Fixed: website junk lines are skipped, the
name is taken from the page's recipe card / heading when available, and times split over several lines are read.
Unit tests: **130 passed**.

**Then:** the Shortcut was changed to **Run JavaScript on Web Page** (script in `shortcutScript.ts`), so it hands over the
site's own recipe data instead of the page's text. E2E: the script is run on a blog-style page (menus, "Skip to
content", recipe card, JSON-LD) and its result put on the clipboard → saved as "Turkey Rice Soup", Soup, yield 6,
10 / 55 min; the in-app "Copy the script" button copies it exactly. Server e2e 16 passed + 1 static-only skipped;
static **17 passed**. Not yet run on a real iPhone.

## 2026-11-30 — Paste a recipe (free) replaces the AI import

| Suite | Result |
|---|---|
| Unit tests | ✅ **124 passed** (new: a realistic website copy sorted into a card — title, servings, times, 11 ingredients incl. ⅓/½ fractions, sections, cans, "to taste", 5 steps, equipment, allergens, make-ahead note; tricky lines: sticks of butter, ranges, T vs t, fl oz, grams, eggs, no-amount lines; no-headings guess with warnings; non-recipes refused) |
| E2E server build | ✅ 13 passed, 1 skipped (static-only) — new: paste → check → save, source link, allergens shown, **no request leaves the device**; non-recipe text explained |
| E2E static build | ✅ **14 passed** |

The AI recipe import (Anthropic API, cook's own key) was reverted at the cook's request: no SDK dependency, no
`api.anthropic.com` in the CSP, and any key saved during that time is deleted on the next app start.

## 2026-11-28 — "Get the app" page

| Suite | Result |
|---|---|
| Unit tests | ✅ 120 passed |
| E2E server build | ✅ 11 passed, 1 skipped (static-only) — new: install page (iPhone steps, QR image loads, copy link), Android user agent sees Android steps first |
| E2E static build | ✅ **12 passed** |
| `npm audit` | ✅ 0 vulnerabilities (new dev-only dependency `qrcode@1.5.4`, used at build time to make the QR image) |

Not verifiable here: the real Android Chrome install prompt and the iPhone Share sheet.

## 2026-11-27 — Prep on Today, Home Screen launch, copy/paste data

| Suite | Result |
|---|---|
| Unit tests | ✅ **120 passed** |
| E2E server build | ✅ 9 passed, 1 skipped (static-only) — new: prep list on Today, `?launch=app` reopens last workspace, data copied from one browser context and pasted into a separate one (separate storage, like Safari vs Home Screen app), garbage paste refused |
| E2E static build | ✅ **10 passed** |

Not verifiable here: real iOS Home Screen storage separation and `navigator.storage.persist()` on a real iPhone.

## 2026-11-19 — Separate texture meals; no diet check on requests

| Suite | Result |
|---|---|
| Unit tests | ✅ **119 passed** |
| E2E server build | ✅ 8 passed, 1 skipped (static-only) |
| E2E static build | ✅ **9 passed** |

## 2026-11-19 — Texture taps count, made-ahead prep, kitchen helper

| Suite | Result |
|---|---|
| Unit tests | ✅ **118 passed** (new: textured slips + grouped undo, made-ahead cover/uncover and next-step suggestions, helper checks) |
| E2E server build | ✅ 8 passed, 1 skipped (static-only) |
| E2E static build | ✅ **9 passed** |

## 2026-11-17 — Editing counts after the fact

| Suite | Result |
|---|---|
| Unit tests | ✅ **110 passed** (new: add/remove/switch on finished counts with textures; invalid changes rejected atomically; archived counts read-only) |
| E2E server build | ✅ 7 passed, 1 skipped (static-only) — St. Ann flow now includes a late admission after finishing the count and checks Production updates |
| E2E static build | ✅ 8 passed |

## 2026-11-17 — Cook feedback round (prep while counting, optional portions, IDDSI textures)

| Suite | Result |
|---|---|
| Type check | ✅ |
| Unit tests | ✅ **108 passed** (new: texture counting, rename carries to textures, optional portions, textures in production) |
| E2E server build | ✅ 7 passed, 1 skipped (static-only offline test) |
| E2E static build | ✅ **8 passed** |

Found and fixed by the e2e run: when the keyboard closed, the sticky Undo / Review bar reappeared instantly
under the finger, so a tap on a nearby "Add" button could land on **Undo**. Bars now return 0.4 s after typing ends.

## 2026-11-17 — Phase 1 + Phase 2 (commit after `39005c6`)

| Suite | Command | Result |
|---|---|---|
| Type check | `npm run typecheck` | ✅ no errors |
| Unit tests (Vitest) | `npm test` | ✅ **106 passed** in 9 files |
| E2E, server build | `npm run build && npm run test:e2e` | ✅ **7 passed**, 1 skipped (offline test is static-only by design) |
| E2E, GitHub Pages static build | `GITHUB_PAGES=true PAGES_BASE= next build && node scripts/write-precache.mjs out && npm run test:e2e:static` | ✅ **8 passed** |
| Dependencies | `npm audit` | ✅ 0 vulnerabilities |
| Contrast (computed, WCAG AA 4.5:1) | script in audit | ✅ all text/background token pairs pass after the accent fix (Stop N Chop 5.18:1, Home 5.02:1) |

### What the tests cover

| Area | Unit tests | E2E |
|---|---|---|
| Meal count creation, rapid taps (500 taps → exactly 500, unique ids, ordered seq), undo to zero | `counting.test.ts`, `reliability.test.ts` | `definition-of-done` |
| Same-box double-tap guard (blocks bounces, never blocks other boxes) | `reliability.test.ts` | "a bounced double tap counts once" |
| Corrections with reasons, unclear slips, review & completion, reopen | `counting.test.ts` | first-release checklist |
| Archiving old counts keeps totals + corrections + reasons; idempotent; survives backup | `reliability.test.ts` | — |
| Storage growth: 1 year of dinner counts with default policy < half of a 5 MB quota | `reliability.test.ts` | — |
| Production math: 25 × 4 oz = 6.25 lb; raw vs cooked yield; buffer; modifications subtracted; never rounds down (60 cases); recipe portions/batches; overrides | `production.test.ts` | `stann-flow` |
| Production plan: lines from count & requests, remembered defaults, reasons required, removed lines stay removed, prep tasks created once and updated without touching "done" | `production.test.ts` | `stann-flow` |
| Readiness: no limits by default, limits need confirmation, out-of-limit detection, void-not-delete, per-service checklist | `production.test.ts` | `stann-flow` |
| Recipe scaling, unit conversion, weight↔volume only with ingredient data | `recipes.test.ts`, `convert.test.ts` | — |
| Backup/restore: round trip, workspace isolation, truncated/tampered/future-version files rejected | `state.test.ts`, `reliability.test.ts` | restore + cross-workspace refusal |
| Schema migrations v1→v6 | `state.test.ts`, `convert.test.ts`, `profiles.test.ts` | — |
| Offline: every screen opens offline after one visit; data entry saved offline | — | `offline.spec.ts` (static) |
| Content-Security-Policy: no violations across the app | — | `offline.spec.ts` (static) |
| Keyboard: focus stays inside sheets; Escape closes | — | "sheets keep keyboard focus inside" |
| Workspace isolation, profiles, shopping delete | `state.test.ts`, `profiles.test.ts` | yes |

### Not tested / blockers

- **Safari on iPhone**: no WebKit engine in this environment. Needs a manual check on a real iPhone
  (install to home screen, keyboard + sticky bars, offline after install). Vibration is unsupported on iOS by design.
- Screen readers (VoiceOver/TalkBack): labels and roles are checked by the e2e selectors, but no screen-reader session was run.
- Real storage quota behavior on a full device.

## Earlier runs

| Date | Unit | E2E | Notes |
|---|---|---|---|
| 2026-11-17 (audit baseline, `29bbb4d`) | 80 passed | 4 passed | before Phase 1 |
