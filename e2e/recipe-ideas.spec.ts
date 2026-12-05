/** Finding recipes without leaving the app's flow: menu dishes → web search; built-in pizza ideas → saved cards. */
import { expect, test } from "@playwright/test";

test("pizza ideas: surprise me, save one, it opens as a recipe", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("http://localhost")) outside.push(r.url());
  });
  await page.goto("/stann/recipes");
  await page.getByRole("button", { name: "🍕 Pizza ideas" }).click();
  const sheet = page.getByRole("dialog", { name: "Pizza ideas" });
  await sheet.getByRole("button", { name: "🎲 Surprise me" }).click();
  await sheet.getByRole("button", { name: "Veggie", exact: true }).click();
  await expect(sheet.getByText("Garden Veggie")).toBeVisible();
  await expect(sheet.getByText("Pepperoni", { exact: true })).toHaveCount(0);
  await sheet.getByRole("button", { name: "Save Garden Veggie to my recipes" }).click();
  await expect(page.getByRole("heading", { name: "Garden Veggie Pizza" })).toBeVisible();
  await expect(page.getByText(/base yield 8 × 1 slice/)).toBeVisible();
  // already saved → the idea links to it instead
  await page.getByRole("button", { name: "← All recipes" }).click();
  await page.getByRole("button", { name: "🍕 Pizza ideas" }).click();
  await expect(page.getByRole("dialog", { name: "Pizza ideas" }).getByRole("button", { name: "Open Garden Veggie Pizza" })).toBeVisible();
  expect(outside).toEqual([]);
});

test("recipes for the menu: dishes without a recipe get web-search links", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 10, 16, 12, 0)); // Mon 11/16, week 2
  await page.goto("/stann/recipes");
  await page.getByRole("button", { name: "🔍 Recipes for the menu" }).click();
  const sheet = page.getByRole("dialog", { name: "Recipes for the menu" });
  const missing = sheet.getByRole("list", { name: "Menu dishes without a recipe" });
  await expect(missing.getByText("Vegetable Frittata", { exact: true })).toBeVisible();
  const link = sheet.getByRole("link", { name: "Search the web for Vegetable Frittata recipes" });
  await expect(link).toHaveAttribute("href", "https://www.google.com/search?q=Vegetable%20Frittata%20recipe");
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(sheet.getByText(/Share → Add to Blockcards/)).toBeVisible();

  // typing a dish in the search box offers a web search too
  await page.keyboard.press("Escape");
  await page.getByRole("searchbox", { name: "Search recipes" }).fill("shepherd's pie");
  await expect(page.getByRole("link", { name: "Search the web for large-batch shepherd's pie recipes" })).toBeVisible();
});
