/** Prep list: slide a task left → Today / Delete (with Undo); later days' menu items go on today's list. */
import { expect, test, type Locator, type Page } from "@playwright/test";

const Q = "?date=2026-11-16&meal=dinner";

/** A real finger slide (touch events, like an iPhone), not a mouse drag. */
async function swipeLeft(page: Page, row: Locator) {
  await row.scrollIntoViewIfNeeded();
  const box = (await row.boundingBox())!;
  const y = box.y + box.height / 2;
  const x0 = box.x + box.width - 20;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y }] });
  for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 - i * 25, y }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
  await expect(row).toHaveAttribute("style", /translateX\(-\d+px\)/);
}

test("slide a prep task to move it to today or delete it", async ({ page }) => {
  await page.goto(`/stann/prep${Q}`);
  const today = page.getByRole("region", { name: /^Today/ });
  const tomorrow = page.getByRole("region", { name: /^Tomorrow/ });

  // a later day's menu item: "+ Today" puts it on today's list (doing it ahead)
  await tomorrow.getByRole("button", { name: "Add Prepare Rosy Apple Slices to today's list" }).click();
  await expect(today.getByText("Prepare Rosy Apple Slices", { exact: true })).toBeVisible();
  await expect(today.getByText(/ahead for/)).toBeVisible();

  // added to tomorrow by mistake → slide → Today
  const addTue = tomorrow.getByRole("button", { name: /^Add .* to Tue's list$/ }).first();
  const label = (await addTue.getAttribute("aria-label"))!.replace(/^Add (.*) to Tue's list$/, "$1");
  await addTue.click();
  const row = tomorrow.locator("[data-swipe-row]", { hasText: label });
  await swipeLeft(page, row);
  await page.getByRole("button", { name: `Move ${label} to today` }).click();
  await expect(today.locator("[data-swipe-row]", { hasText: label })).toBeVisible();
  await expect(tomorrow.locator("[data-swipe-row]", { hasText: label })).toHaveCount(0);

  // slide → Delete, then Undo
  const mine = today.locator("[data-swipe-row]", { hasText: label });
  await swipeLeft(page, mine);
  await page.getByRole("button", { name: `Delete ${label}` }).click();
  await expect(mine).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(mine).toBeVisible();

  // a plain tap still ticks it (the swipe doesn't get in the way)
  await today.getByRole("checkbox", { name: `Mark done: ${label}` }).click();
  await expect(today.getByRole("checkbox", { name: `Mark not done: ${label}` })).toBeVisible();
});

test("slide to delete on the Count screen's prep list", async ({ page }) => {
  await page.goto(`/stann/counts${Q}`);
  await page.getByRole("button", { name: /Start counting dinner/ }).click();
  const card = page.getByRole("region", { name: /^Prep list/ });
  await card.getByRole("textbox", { name: "New prep task" }).fill("Pull biscuits");
  await card.getByRole("button", { name: "Add", exact: true }).click();
  const row = card.locator("[data-swipe-row]", { hasText: "Pull biscuits" });
  await swipeLeft(page, row);
  await page.getByRole("button", { name: "Delete Pull biscuits" }).click();
  await expect(row).toHaveCount(0);
});
