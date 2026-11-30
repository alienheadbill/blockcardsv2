/** Paste a recipe copied from a website → sorted into a card on the phone → checked → saved. No AI, no network. */
import { expect, test } from "@playwright/test";

const COPIED = `Print Recipe
Best Meatloaf
Servings: 8
Prep Time: 15 mins
Total Time: 1 hr 15 mins
Ingredients
2 lbs ground beef
1 cup breadcrumbs
2 large eggs
¾ cup milk
1 tsp salt
½ cup ketchup
Instructions
1. Preheat oven to 350°F.
2. Mix everything except the ketchup in a large bowl.
3. Shape into a loaf in a loaf pan and spread the ketchup on top.
4. Bake about 1 hour, until the internal temperature is right.`;

test("paste a copied recipe, check it, save it", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://localhost")) outside.push(r.url());
  });
  await page.goto("/home");
  await page.getByRole("button", { name: "📋 Paste a recipe" }).click();
  const sheet = page.getByRole("dialog", { name: "Paste a recipe" });
  await sheet.getByRole("textbox", { name: "Pasted recipe" }).fill(COPIED);
  await sheet.getByRole("textbox", { name: "Recipe link" }).fill("https://example.com/meatloaf");
  await sheet.getByRole("button", { name: "Sort it into a card" }).click();

  const editor = page.getByRole("dialog", { name: "Check pasted recipe" });
  await expect(editor.getByText(/Sorted from the text you pasted/)).toBeVisible();
  await expect(editor.getByRole("textbox", { name: "Name", exact: true })).toHaveValue("Best Meatloaf");
  await expect(editor.getByRole("textbox", { name: /Ingredients/ })).toHaveValue(/2 lb ground beef[\s\S]*0.75 cup milk/);
  await expect(editor.getByRole("textbox", { name: /Steps/ })).toHaveValue(/^Preheat oven to 350°F\./);
  await editor.getByRole("button", { name: "Save recipe" }).click();

  await page.getByRole("button", { name: /Best Meatloaf/ }).click();
  await expect(page.getByRole("heading", { name: "Best Meatloaf" })).toBeVisible();
  await expect(page.getByRole("link", { name: "example.com" })).toHaveAttribute("href", "https://example.com/meatloaf");
  await expect(page.getByText(/Milk, Egg, Wheat\/Gluten/)).toBeVisible();
  expect(outside).toEqual([]); // nothing left the phone
});

test("text that isn't a recipe gets a plain explanation", async ({ page }) => {
  await page.goto("/home");
  await page.getByRole("button", { name: "📋 Paste a recipe" }).click();
  const sheet = page.getByRole("dialog", { name: "Paste a recipe" });
  await sheet.getByRole("textbox", { name: "Pasted recipe" }).fill("hello");
  await sheet.getByRole("button", { name: "Sort it into a card" }).click();
  await expect(sheet.getByText(/Paste the whole recipe/)).toBeVisible();
});
