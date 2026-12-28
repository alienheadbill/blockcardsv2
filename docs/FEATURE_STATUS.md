# Feature status

✅ implemented & tested · 🟡 partial · ⬜ planned · ⛔ blocked

## St. Ann's

| Feature | Status | Notes |
|---|---|---|
| Today command center (current service, steps, attention list, coming up) | ✅ | Service follows profile meals + configurable serving times |
| 4-week rotating menu, overrides, corrections, history | ✅ | |
| Meal counting (event log, undo, corrections, unclear slips, modifications, review/complete) | ✅ | |
| Write-your-own tally boxes | ✅ | |
| Late admits / discharges / switches on open or finished counts, with reasons and a visible change list | ✅ | Count stays finished; Today updates live |
| Texture taps count the slip in the tally (grouped undo) | ✅ | |
| Made-ahead prep: finishing ahead hides the other day's task and suggests the next step | ✅ | Untick restores |
| Kitchen helper (rule-based checks on Count and Today) | ✅ | No AI, offline, nothing leaves the phone |
| AI assistant (Claude) | ⬜ | Needs the owner's decision: API key + cost, and data would leave the phone — see roadmap |
| Prep list built while counting (menu for today + 2 days, tap to add, check off) | ✅ | Replaced the Notes box |
| IDDSI texture counters per entrée (L3–L7), level guide with a reference-only Drinks tab | ✅ | Counts what the slip says. Drinks not counted (cook doesn't handle them) |
| Double-tap guard, compact mode, haptics (Android) | ✅ | iPhone can't vibrate |
| Count by unit | ✅ | Off by default |
| Special requests, daily regulars | ✅ | Fictional rooms only. Diet-check step is optional, off by default |
| Separate texture meals (purée etc. that isn't the entrée), own tally | ✅ | |
| Production step (portion math) | ❌ Removed | Removed at the cook's request (2026-12-02). The math is still in `src/lib/production.ts` and its tests, unused by the UI; old links go to Today |
| Prep templates, suggestions | ✅ | Later days' suggestions: + Today (do ahead) or + that day |
| Supplier ordering (Order tab): item list with pars + Friday par, import an order guide CSV, count on Mon/Wed/Fri, order = back to par, copy / CSV, mark ordered, past orders, Today reminder | ✅ | No connection to US Foods — the order is placed in their app/site |
| Monthly recap (Reports): month + week-by-week totals of what was ordered, textures, add-ons and requests (who / how many), meal filter, print, CSV | ✅ | |
| Serving mode: full-screen count (with textures, add-ons) + requests to tick off, screen kept on | ✅ in tests (wake lock simulated); ⚠ not yet tried on a real iPhone |
| Recipes for the menu (web-search links per dish), web search from the recipe search box | ✅ | Opens the phone's browser; nothing is sent by the app |
| Pizza ideas (24 built-in, filter, Surprise me, save as a scalable card) | ✅ | |
| Slide a prep task left → Today / Delete (Undo) | ✅ | Touch events, tested with simulated finger slides; not yet tried on a real iPhone |
| Service readiness checklist | ✅ | |
| Temperature log with facility-configured limits | ✅ | Blank by default |
| MealSuite / US Foods integration | ⬜ | Needs export files or API access from the facility; see roadmap |
| Real residents / diet orders | ⛔ | Requires facility approval, auth, secure server — see `SECURITY_CHECKLIST.md` |

## Stop N Chop

| Feature | Status |
|---|---|
| Ticket builder, line board, status flow, item counts | ✅ |
| Menu with linked recipe food cost % | ✅ |
| Stock with par levels → restock list | ✅ |
| Daily sales summary | ✅ |
| Order timers, per-line modifications | ⬜ |
| Supplier package pricing, ingredient-based recipe cost | ⬜ |
| Explicit stock deduction, waste log | ⬜ |

## Home Kitchen

| Feature | Status |
|---|---|
| Recipes with scaling, units, revisions | ✅ |
| Weekly meal plan → grocery list | ✅ (names only, no quantities) |
| Grocery list (add, check, delete) | ✅ |
| Pantry with par levels | ✅ |
| Favorites, expiry/location, servings, pantry-aware quantities | ⬜ |
| Leftovers, cost per meal | ⬜ |

## Shared

| Feature | Status |
|---|---|
| Three themed, isolated workspaces | ✅ |
| Profiles (view presets per device) | ✅ |
| Measurement converter (all pages, per ingredient) | ✅ |
| Offline (all pages after first visit) | ✅ static build |
| Backup / restore / undo restore, storage meter | ✅ |
| Install to home screen (PNG icons); icon opens last workspace | ✅ (not verified on a real iPhone) |
| Prep list on the Today screen | ✅ |
| Copy / paste all data between Safari and the Home Screen app; persistent-storage request; Safari note on iPhone | ✅ |
| "Get the app" page: iPhone/Android steps, Android Install button, QR code, share/copy link | ✅ |
| Home Screen widget | ⛔ not possible for web apps on iOS (needs a native App Store app) |
| Multi-device sync, logins | ⬜ needs a server; not in the public demo |
| Recipe editor accepts ingredients as written (ranges, amount last, no amount = to taste, "a dash of"); unmeasured items don't scale; ranges scale | ✅ | |
| Paste a recipe → sorted into a card (on the phone, free, no AI) | ✅ |
| Recipe from a photo (iPhone Live Text copies the words → one tap saves the card), broken lines joined | ✅ in tests (photo text simulated); ⚠ not yet tried with a real photo |
| Share a recipe page from Safari (free iPhone Shortcut) → one tap saves it | ✅ in tests; ⚠ Shortcut not yet tried on a real iPhone |
| AI features | ⛔ the cook doesn't want a paid API; an AI recipe import was built and then removed at their request |
