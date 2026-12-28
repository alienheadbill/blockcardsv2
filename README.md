# Kitchen Blockcards

A phone-first kitchen notebook: meal counts, special requests, prep lists, the 4-week rotating menu and
scalable recipes. It copies the paper workflow (slip stack → tally → requests → prep list) instead of
replacing it with a restaurant system.

Three separately themed workspaces with their own data:

| Workspace | Theme | Screens |
|---|---|---|
| **St. Ann Rehabilitation** | navy & gold | Today · Counts · Prep · Menu · Order · Recipes · Reports |
| **Stop N Chop** (food truck) | charcoal & orange | Orders · Prep · Menu · Stock · Recipes · Reports |
| **Home Kitchen** | sage & cream | Recipes · Meal Plan · Shopping · Pantry |

> **Demo mode only.** Data stays in this browser on this device and uses fictional rooms such as
> "Demo 104". Don't enter real resident names or health information. Facility mode is switched off until
> the items in [`docs/SECURITY_CHECKLIST.md`](docs/SECURITY_CHECKLIST.md) are done.

## Run it

Requires Node 20+.

```bash
npm install
npm run dev          # http://localhost:3000
```

Production build:

```bash
npm run build
npm start            # http://localhost:3000
```

On an iPhone, open the site in Safari → Share → **Add to Home Screen** to install it like an app.

### GitHub Pages (free hosting)

The workflow in `.github/workflows/pages.yml` builds a static copy of the app and publishes it to
**https://alienheadbill.github.io/blockcardsv2/** on every push.

One-time setup: on GitHub, open the repository → **Settings → Pages** → under *Build and deployment*,
set **Source** to **GitHub Actions**. Then re-run the latest "Publish to GitHub Pages" run from the
**Actions** tab (or push any change).

To build the static site yourself: `GITHUB_PAGES=true npm run build` → files in `out/`.

## Tests

```bash
npm test             # unit tests (counting, undo, rotation, requests, prep, scaling, backup, isolation)
npm run typecheck
npm run build && npm run test:e2e   # Playwright: walks the release checklist on an iPhone-sized screen
```

## Recipe from a photo (free, no AI)

Recipes → **📷 Add a recipe from a photo**. The iPhone reads the words itself (Live Text — built in, free, on the
phone): in the **Camera**, point at the recipe → tap the Live Text button → **Copy All** (or open a photo in
**Photos** → Live Text → Select All → Copy), then tap the button and the recipe is saved and opened with a note to
check it. Optional one-tap Shortcut: Take Photo → Extract Text from Image → Copy to Clipboard. Lines the photo broke
at the edge of the card are joined back together. Printed recipes work best; Android: Google Lens → Copy text.

**With a Claude plan:** a private "Recipe scanner" page in the owner's claude.ai account (made with Claude; it asks
Claude on the viewer's own plan — no API key, about one chat message per scan) takes the photo, has Claude read
it — handwriting too — and rewrite the steps one action each, and **📋 Copy for Blockcards** copies it as a
schema.org Recipe, which **📷 Add a recipe from a photo** reads exactly (sections like "For the glaze:" included).

## Typing your own recipe

Recipes → **+ New**. Write ingredients the way you'd write them on paper — "2.5 lb cooked chicken (diced)",
"3-4 zucchini", "half & half 1/2 gal" (amount at the end is fine), "black pepper" (no amount = to taste),
"a dash of sage". Seasonings without an amount show as "to taste" / "a dash" and don't scale; a range like
"3-4" scales as a range (15–20 at five times the batch).

## Paste a recipe (free, no AI)

Recipes → **📋 Paste a recipe**. On the recipe website, copy the recipe (title through the last step — the site's
Print view is cleanest), paste it, and tap **Sort it into a card**. The app — on the phone, with no AI, internet or
cost — finds the title, servings, times, ingredients (amounts and units: fractions like ½, "1 stick butter", "4–5 cups",
"(14.5 oz) can", "to taste"), "For the sauce:" sections and numbered steps, and fills in equipment, allergens to verify
and a temperature check for meat/eggs. The draft opens in the editor to check, then Save; it scales like any recipe and
keeps the optional source link. It doesn't rewrite the wording of the steps.

## Share a recipe from Safari (free, no AI)

On the recipe page in Safari: **Share → Add to Blockcards**, then open the app → Recipes → **📥 Add the shared recipe**.
It's saved straight away (with a note to give it a quick check).

"Add to Blockcards" is a free iPhone Shortcut you make once — the steps are in the app under "How to share a recipe
from Safari": turn on Settings → Apps → Shortcuts → Advanced → **Allow Running Scripts**; tap **📋 Copy the script** in the
app; in the Shortcut add **Run JavaScript on Web Page**, paste the script, then **Copy to Clipboard** (JavaScript Result);
receive input from the **Share Sheet**. The script (`src/lib/recipes/shortcutScript.ts`) runs on the page already open in
Safari and hands over the site's schema.org Recipe data — the exact name, servings, times, ingredients and steps that
most recipe sites publish for search engines — plus the page text as a fallback. Because it reads the open page, sites
that block downloads still work. Steps are split one action per step but not reworded. Android: use Paste a recipe.

## Finding recipes and ideas (free, no AI)

- **🔍 Recipes for the menu** (St. Ann's → Recipes): every dish on your menu for the next week (or 4 weeks) that has no
  recipe yet, with **🔍 Recipes** and **🔍 For 50** (large-batch) buttons that open a web search in the phone's browser.
  Dishes you already have a recipe for are listed separately and open it. Found one? Share → Add to Blockcards → 📥.
- Typing a dish in the recipe search box also offers the two web searches.
- **🍕 Pizza ideas** (every workspace): 24 combinations written for the app — Classic, Meaty, Veggie, Something
  different, Breakfast — with 🎲 Surprise me. **+ Save to my recipes** makes a normal card for one 16-inch pizza
  (8 slices) that scales like any recipe. Nothing is fetched; allergens still need checking against labels.

## Getting the app (iPhone & Android)

Send people to **https://alienheadbill.github.io/blockcardsv2/install/** (or the "📲 Get the app" button on the
start screen). It shows the right steps for their phone, a QR code to scan, and Share / Copy link buttons.
iPhone: Safari → Share → Add to Home Screen. Android: an **Install** button (Chrome), or ⋮ → Install app.
No App Store, free, updates itself. Each phone keeps its own data.

If the app ever moves to a different address, regenerate the QR code: `node scripts/make-qr.mjs <new install URL>`.

We deliberately don't use "enterprise certificate" installs (Settings → VPN & Device Management → Trust): they're
only allowed for a company's own staff, and Apple revokes certificates used to hand apps to the public — the app
would stop opening on everyone's phone at once.

## On the iPhone Home Screen

- Add the app with Safari → Share → **Add to Home Screen**. The icon opens straight to the workspace you used last,
  and **Today** shows your prep list (same list as the Prep tab and the Count screen) with the menu for today,
  tomorrow and the day after.
- **The Home Screen app and Safari keep separate copies of your data** (an iPhone rule for web apps), and Safari
  can clear its copy after 7 days without a visit. Use the Home Screen app. To move data over: **Copy my data**
  (Reports → Backup & restore, or the note shown in Safari) → open the Home Screen app → Reports → **Paste my data**.
- The app asks the phone to keep its data (persistent storage) where supported.
- A live Home Screen *widget* isn't possible for a web app on iPhone; that would need an App Store app.

## Fixing the prep list (slide left)

Slide any prep task to the left — on the Prep tab, Today or the Count screen — to show **Today** (moves a task from
another day onto today's list; it still counts as made ahead for its day) and **Delete** (with **Undo** in the message
for a few seconds). On the Prep tab, menu suggestions under Tomorrow / Two Days Ahead have **+ Today** (do it ahead
today — the usual choice) and **+ Thu** (put it on that day's list).

## Made-ahead prep

Add something for a later day from the Prep list card (e.g. tomorrow's pizza) and tick it done: that day's
"make pizza" task disappears and its suggestion becomes the next step ("Cook / finish Pizza — made ahead Wed",
"Reheat…" for soups, "Portion & serve…" for cold items). Untick it and everything comes back.

## Kitchen helper

A line under the count — "✓ everything looks right so far" or "⚠ 2 things to check" — and the same notes on
Today. It's a set of plain rules that run on the phone (no AI, nothing is sent anywhere): a count far from the
usual for that meal, a menu entrée with no tally box, unclear slips, more textures or "no bun"s than meals,
requests not diet-checked, the count unfinished within an hour of serving, open prep near service, nothing
pulled to thaw for tomorrow, no temperatures logged after service. "Got it" hides a note.

## Profiles (who's cooking)

Tap the name badge under the workspace title (e.g. **👤 Night cook ▾**) to switch profiles or edit them.
Profiles only change what you see on this phone; the kitchen's data is shared.

| Workspace | Starting profiles |
|---|---|
| St. Ann | **Night cook** (11 AM – 7 PM, dinner only — active by default), **Day cook** (6 AM – 2 PM, breakfast & lunch), **Everything** |
| Stop N Chop | **Owner** (all tabs), **Line cook** (orders, prep, recipes) |
| Home | **Me** |

Each profile sets the meals you work, which meal Counts opens on, and which bottom tabs show. Meals you
don't work are hidden on Today, Counts, Prep, Menu and Reports, but always one tap away
("Other meals" / "Show all meals") — e.g. for trayed sausage or a lunch dessert.

These are not password-protected logins; real staff accounts need the server version (see the security checklist).

## St. Ann's: from menu to service

**Today** shows your current service (from your profile and the serving times in Reports → Kitchen settings)
as three steps — **Count → Prep → Ready** — each marked done / needs attention / to do, plus a
"needs attention" list and what's coming up. The same step bar sits on top of each of those screens.
(There used to be a Production step for portion math; it was removed at the cook's request — they eyeball it.)

- **Ready** has an editable service checklist and a temperature log. Temperature limits are blank until you
  enter your facility's approved limits (FDA Food Code reference values can be filled in, but you must confirm
  them). The app reports whether a reading is inside your limits; it never declares food safe.

## Serving mode

**🍽 Serving mode** (on Today, and on the Count screen once the count is finished) fills the screen with big type
for the service: the total, each entrée's count with its textures (e.g. "2 Chicken Pot Pie · 1 Puréed"), texture
meals, add-ons like "No biscuit", and that service's requests — the same dish grouped together ("3 × Grilled cheese · 2 left"), one-offs after. Tap a request to tick it off as it goes out
("3 of 7 out"); ticks are saved. The screen stays on while it's open (Screen Wake Lock — iPhone Home Screen apps need
iOS 18.4+, Safari 16.4+; the header says whether it's working). **Done** leaves and lets the screen sleep again.

## Ordering (US Foods)

The **Order** tab keeps St. Ann's supplier order list and does the order count. Deliveries come **Mon / Wed / Fri**
and the order goes in **the day before** (Sun / Tue / Thu) — change either under Items → Supplier & deliveries. The
top of the tab shows the next delivery and when its order is due; on an order day **Today** shows "Order today for
Wed's US Foods delivery" until it's marked as ordered.

- **Items**: name, product # and pack (optional), what you count in (case, each, bag…), where it's stored (Freezer,
  Cooler, Dry, Paper & chemicals), **par** (what to have on hand after a delivery) and an optional **Friday par**
  for the weekend. Add them one at a time, **Import list** (an order-guide CSV exported from US Foods, rows pasted
  from a spreadsheet, or one name per line — columns are found by their headings; duplicates are skipped), or
  start from a sample list.
- **Count & order**: grouped by storage area. Type what's on hand (½ cases are fine); the order is what gets you
  back to par, rounded up (Friday's delivery uses the Friday par). − / + changes it; "Changed from 2 · Undo".
- **Review order** → **Copy order** (text to type into the US Foods app or text to someone), **Spreadsheet** (CSV
  with product #s) → **Mark as ordered**. **Past orders** keeps each order.

The app doesn't connect to US Foods (there's no free way to); you still place the order in their app or website.

## Monthly recap

Reports → **📅 Monthly recap**: pick a month (‹ ›) and All meals or one meal. You get the month's totals (meals,
services counted, requests), then **Whole month** and **Week by week** (Sunday–Saturday, labelled with the menu
rotation week, e.g. "Week 2 · Nov 15 – Nov 21"). Each week lists **every day**, and under each day each meal's
counts (every tally box with its number and textures, the meal total) and its requests with who asked — pick one
meal (e.g. Dinner) to see just that. **Week totals** and **Whole month** show what was **ordered** (every entrée/tally box with its
total, how many days it was on, and texture counts), add-ons like "No biscuit", and **requests** (item, how many,
how many times and how many people — tap to see who). Print it or download a CSV. Same dish written two ways
("Grilled Chicken" / "grilled chicken") is one line.

## Counting a stack of slips

1. **Counts** opens on Dinner. The tally boxes are pre-written from the menu ("Vegetable Frittata",
   "Chicken Pot Pie"). Write over them however you like ("Veggfritata", "Chicken pot"), add another box, or
   start with no printed menu at all. Tap **Start counting**.
2. One tap on a box = one slip, with a running number and tally marks in fives. Tap ✎ on a box to rename it
   any time (the count stays), or **+ Add a tally box** mid-count.
3. Build today's prep list right there: the **Prep list** card shows the menu for today, tomorrow and the day
   after — tap an item to add it to today's list, type your own, and check things off.
4. **Texture meals that aren't the entrée** (e.g. a purée made from something else): tap Puréed / Minced & Moist /
   Soft & Bite-Sized under "Texture meals" at the top of the Textures card. Each counts a meal in its own tally;
   tap ✎ to name what you made. It shows in the count totals.
5. **Textures (IDDSI)** that *are* the entrée: for a slip with a texture, tap Puréed (L4), Minced & Moist (L5) or Soft & Bite-Sized (L6)
   under the entrée **instead of** the big box — it counts the meal in the tally and marks the texture (Undo takes
   both back), as the slips say (Liquidised L3 and Easy to Chew L7 under "More levels"; "Level guide" explains each, with thickened-drink
   levels on a separate Drinks tab for reference only). These
   texture counts show up in the count totals.
4. **Modifications**: tap a suggestion like "+ No bun – Sloppy Joe" or "+ No biscuit – Chicken Pot Pie"
   (or type your own) to count it. They never change the meal total.
5. **Unclear slip** for anything you can't read — you'll pick the meal before finishing.
6. **Late admissions and changes** — on an open *or finished* count, tap **Late admit / change**: Add, Remove or
   Switch a meal (with a texture if the slip has one), tap a reason (Late admission, Discharged / left,
   Changed their mind…), Save. A finished count stays finished; the change shows in **Changes** with its time and
   reason, and Today updates on its own. (Counts older than the archive
   window can't be changed.)
7. **Undo** reverses the last tap. **Manual correction** needs a reason. Everything is in the tap log.
8. **Review & finish** shows totals per entrée and per unit, warns if a unit has no slips, and locks the count.
   If you happen to know the stack size you can enter it under Count tools, but you don't have to.

Special requests go under the count, like the notebook. Enter the room number and tap **L** or **R** for the
side of the room, and optionally the unit. There's no diet-check step (it can be switched on in Reports →
Kitchen settings if a kitchen wants it). Tick **Repeat every day** for someone who gets the
same thing daily; the app then offers "Add for today" each day until you stop it.

## Converting measurements

- Tap **Convert** at the top of any page: type an amount, pick a unit, and (optionally) the ingredient.
  You'll see it in tsp, tbsp, fl oz, cups, pints, quarts, gallons, oz, lb, g, kg, ml and L.
- On a recipe, tap any ingredient amount to convert it, or switch the whole list between
  **Kitchen**, **As written** and **Metric**.
- **oz** always means weight and **fl oz** means volume. 8 fl oz = 1 cup exactly, but 8 oz *by weight*
  of dry elbow macaroni is about 2 cups.
- Cups ↔ weight uses typical values for ~60 common ingredients (USDA / standard kitchen charts), marked "≈".
  Weigh something once and use **Save my own conversion** — your numbers then win over the built-in ones.

## First-time setup

- Rotation is set and confirmed: Week 1 started Sunday, Nov 8, 2026 (Mon Nov 16 = Week 2).
- Menu flags from the photos are resolved ([details](docs/MENU_TRANSCRIPTION.md)).
- **Reports → Kitchen settings**: serving times (dinner 4:45), the meal Counts opens on, unit names,
  counting mode, tally marks, optional unit tabs (off by default), and whether to also count menu sides/desserts/fruit (off by default).
- **Reports → Backup & restore**: download a JSON backup and restore it later or on another device.

## Docs

- [Architecture & migration plan](docs/ARCHITECTURE.md)
- [Database schema (PostgreSQL)](db/schema.sql)
- [Menu transcription notes](docs/MENU_TRANSCRIPTION.md)
- [Deployment & security checklist](docs/SECURITY_CHECKLIST.md)

Starter recipes are references, not facility-approved production recipes, and their allergen lists must be
checked against product labels.
