/** Recipe from a photo: iPhone Live Text copies the words → one tap saves the card (no AI, nothing sent). */
import { expect, test } from "@playwright/test";

const LIVE_TEXT = `Baked Ziti
Serves 8
INGREDIENTS
1 lb ziti pasta
1 lb ground beef or Italian
sausage
2 cups shredded mozzarella
DIRECTIONS
Heat the oven to 375°F. Boil the ziti until just
tender and drain.
Bake 25 minutes, until bubbling.`;

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
});

test("copied photo text becomes a saved recipe in one tap", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://localhost")) outside.push(r.url());
  });
  await page.goto("/stann/recipes");
  await page.evaluate((t) => navigator.clipboard.writeText(t), LIVE_TEXT);
  await page.getByRole("button", { name: "📷 Add a recipe from a photo" }).click();
  await expect(page.getByRole("heading", { name: "Baked Ziti" })).toBeVisible();
  await expect(page.getByText(/Added from a photo — the phone read the text/)).toBeVisible();
  await expect(page.getByRole("button", { name: /ground beef or Italian sausage/ })).toBeVisible();
  await expect(page.getByText("Boil the ziti until just tender and drain.", { exact: true })).toBeVisible();
  expect(outside).toEqual([]);
});

test("nothing copied yet shows how to copy text from a photo", async ({ page }) => {
  await page.goto("/stann/recipes");
  await page.evaluate(() => navigator.clipboard.writeText(""));
  await page.getByRole("button", { name: "📷 Add a recipe from a photo" }).click();
  const help = page.getByRole("dialog", { name: "Recipes from a photo" });
  await expect(help.getByText(/No recipe was copied yet/)).toBeVisible();
  await expect(help.getByText("Copy All")).toBeVisible();
  await expect(help.getByText("Extract Text from Image")).toBeVisible();
});

test("the Recipe scanner's copy is saved exactly in one tap", async ({ page }) => {
  const ld = {
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: "Grandma's Meatloaf",
    recipeIngredient: ["2 lb ground beef", "For the glaze:", "1/2 cup ketchup"],
    recipeInstructions: [{ "@type": "HowToStep", text: "Heat the oven to 350°F." }, { "@type": "HowToStep", text: "Bake 1 hour." }],
    recipeYield: "8 servings",
  };
  const copied = `<html><body><script type="application/ld+json">${JSON.stringify(ld)}</script></body></html>`;
  await page.goto("/stann/recipes");
  await page.evaluate((t) => navigator.clipboard.writeText(t), copied);
  await page.getByRole("button", { name: "📷 Add a recipe from a photo" }).click();
  await expect(page.getByRole("heading", { name: "Grandma's Meatloaf" })).toBeVisible();
  await expect(page.getByText(/base yield 8 ×/)).toBeVisible();
  await expect(page.getByRole("region", { name: /^Ingredients/ })).toContainText("(for the glaze)");
});
