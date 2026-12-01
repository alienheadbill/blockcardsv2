/** Safari → Share → "Add to Blockcards" Shortcut copies the page → one tap in the app saves the recipe. */
import { expect, test } from "@playwright/test";
import { SHORTCUT_SCRIPT } from "../src/lib/recipes/shortcutScript";

const PAGE = `<!doctype html><html><head><link rel="canonical" href="https://recipes.example.com/sloppy-joes/">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Recipe","name":"Weeknight Sloppy Joes",
"recipeYield":"6 servings","prepTime":"PT10M","totalTime":"PT30M",
"recipeIngredient":["1 lb ground beef","1/2 cup ketchup","1 tbsp brown sugar","6 hamburger buns"],
"recipeInstructions":[{"@type":"HowToStep","text":"Brown the beef in a skillet and drain the fat. Stir in the ketchup and brown sugar."},{"@type":"HowToStep","text":"Simmer 10 minutes and spoon onto the buns."}]}
</script></head><body><h1>Weeknight Sloppy Joes</h1></body></html>`;

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
});

test("a shared recipe page is saved with one tap", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://localhost")) outside.push(r.url());
  });
  await page.goto("/home");
  // what the Shortcut leaves on the clipboard: the page itself
  await page.evaluate((html) => navigator.clipboard.writeText(html), PAGE);
  await page.getByRole("button", { name: "📥 Add the shared recipe" }).click();

  await expect(page.getByRole("heading", { name: "Weeknight Sloppy Joes" })).toBeVisible();
  await expect(page.getByText(/Added from a shared page — give the amounts/)).toBeVisible();
  await expect(page.getByRole("link", { name: "recipes.example.com" })).toHaveAttribute("href", "https://recipes.example.com/sloppy-joes/");
  await expect(page.getByText("Brown the beef in a skillet and drain the fat.", { exact: true })).toBeVisible();
  await expect(page.getByText("Stir in the ketchup and brown sugar.", { exact: true })).toBeVisible();
  expect(outside).toEqual([]);

  // it's saved: still there after a reload
  await page.reload();
  await expect(page.getByRole("heading", { name: "Weeknight Sloppy Joes" })).toBeVisible();
  await expect(page.getByText(/base yield 6 ×/)).toBeVisible();
});

test("only a link on the clipboard shows the one-time setup", async ({ page }) => {
  await page.goto("/home");
  await page.evaluate(() => navigator.clipboard.writeText("https://recipes.example.com/sloppy-joes/"));
  await page.getByRole("button", { name: "📥 Add the shared recipe" }).click();
  const help = page.getByRole("dialog", { name: "Share recipes from Safari" });
  await expect(help.getByText(/Only the link was copied/)).toBeVisible();
  await expect(help.getByText("One-time setup (a few minutes, free)")).toBeVisible();
});

test("the Shortcut's script reads the open page; the app saves the exact recipe", async ({ page }) => {
  // a recipe blog page as Safari has it open: menus, "Skip to content", recipe card, hidden recipe data
  await page.setContent(`<a href="#c">Skip to content</a><nav>Home Recipes About</nav><h1>The Best Turkey Rice Soup (Leftovers!)</h1>
    <p>Long story about the holidays…</p><div class="wprm-recipe-name">Turkey Rice Soup</div>
    <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Recipe","name":"Turkey Rice Soup","recipeYield":["6","6 servings"],
    "prepTime":"PT10M","cookTime":"PT45M","totalTime":"PT55M","recipeIngredient":["2 tablespoons olive oil","1 yellow onion, diced","6 cups turkey broth","1 cup long grain white rice","2 cups cooked turkey, cubed"],
    "recipeInstructions":[{"@type":"HowToStep","text":"In a large pot over medium heat, add olive oil and the onion. Cook until softened, about 8-10 minutes."},{"@type":"HowToStep","text":"Add broth and rice; simmer 20 minutes. Add the turkey."}]}]}</script>`);
  // what "Run JavaScript on Web Page" does: run the script, take what it passes to completion()
  const result = await page.evaluate((src) => new Promise<string>((done) => new Function("completion", src)(done)), SHORTCUT_SCRIPT);
  expect(result).toContain("application/ld+json");

  await page.goto("/home");
  await page.getByRole("button", { name: "How to share a recipe from Safari (one-time setup)" }).click();
  await page.getByRole("button", { name: "📋 Copy the script" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(SHORTCUT_SCRIPT);
  await page.keyboard.press("Escape");

  await page.evaluate((r) => navigator.clipboard.writeText(r), result);
  await page.getByRole("button", { name: "📥 Add the shared recipe" }).click();
  await expect(page.getByRole("heading", { name: "Turkey Rice Soup", exact: true })).toBeVisible();
  await expect(page.getByText(/Soup · base yield 6 × .* active 10 min · total 55 min/)).toBeVisible();
});
