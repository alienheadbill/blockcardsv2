/** A recipe typed the way a cook writes it ("3-4 Zucchini", "Black pepper", "A dash of sage") saves and reads back. */
import { expect, test } from "@playwright/test";

const INGREDIENTS = `3-4 Zucchini
2-3 Summer Squash
1-2 Onions
Half/Half 1/2 Gal
1 gal Chicken Broth
1/2 pound butter
Black pepper
Nutmeg
A dash of sage`;

test("save a recipe written without exact measurements", async ({ page }) => {
  await page.goto("/stann/recipes");
  await page.getByRole("button", { name: "+ New" }).click();
  const editor = page.getByRole("dialog");
  await editor.getByRole("textbox", { name: "Name", exact: true }).fill("Squash Soup");
  await editor.getByRole("textbox", { name: /Ingredients/ }).fill(INGREDIENTS);
  await editor.getByRole("textbox", { name: /Steps/ }).fill("Sauté celery, onion, carrot in butter 5-7 min\nAdd squash and zucchini\nPuree soup");
  await editor.getByRole("button", { name: "Save recipe" }).click();

  await page.getByRole("button", { name: /^Squash Soup/ }).click();
  await expect(page.getByRole("heading", { name: "Squash Soup" })).toBeVisible();
  const list = page.getByRole("region", { name: /^Ingredients/ });
  // made for 10, shown at 50 portions: the 3-4 zucchini range scales to 15–20
  await page.getByRole("textbox", { name: "Portions" }).fill("10");
  await expect(list.getByRole("button", { name: "Convert 3–4 zucchini" })).toBeVisible();
  await page.getByRole("textbox", { name: "Portions" }).fill("50");
  await expect(list.getByRole("button", { name: "Convert 15–20 zucchini" })).toBeVisible();
  await expect(list.getByRole("button", { name: "Convert 2 1/2 gal half/half" })).toBeVisible();
  await expect(list.getByRole("listitem").filter({ hasText: "black pepper" })).toContainText("to taste");
  await expect(list.getByRole("listitem").filter({ hasText: "sage" })).toContainText("a dash");
  await expect(list.getByRole("button", { name: /nutmeg/ })).toHaveCount(0); // no fake amount to convert

  // edit and save again — it reads back the same way
  await page.getByRole("button", { name: "Edit" }).click();
  await expect(page.getByRole("dialog").getByRole("textbox", { name: /Ingredients/ })).toHaveValue(/black pepper, to taste\nnutmeg, to taste\nsage, a dash/);
  await page.getByRole("dialog").getByRole("button", { name: "Save recipe" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(list.getByRole("listitem").filter({ hasText: "sage" })).toContainText("a dash");
});
