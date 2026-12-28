/** St. Ann's: US Foods order list; deliveries Mon/Wed/Fri ordered the day before; count, review, copy, mark ordered. */
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ context, page }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.clock.setFixedTime(new Date(2026, 11, 29, 10, 0)); // Tuesday, Dec 29 — order day for Wednesday's truck
});

test("import the list, count, order, copy and mark it ordered", async ({ page }) => {
  // Today reminds on order days
  await page.goto("/stann");
  await page.getByRole("link", { name: /Order today for Wed's US Foods delivery/ }).click();
  await expect(page.getByRole("heading", { name: "Next delivery: Wed, Dec 30" })).toBeVisible();
  await expect(page.getByTestId("order-due")).toHaveText("🛒 Order by today (Tue, Dec 29)");
  await page.getByRole("button", { name: "Set up the item list" }).click();

  // import an order guide export
  await page.getByRole("button", { name: "Import list" }).click();
  await page.getByRole("textbox", { name: "Items to import" }).fill(`Product Number,Product Description,Pack Size,Storage,Par
1234567,"BEEF, GROUND 80/20",4/5 LB,Freezer,4
7654321,MILK 1%,4/1 GA,Cooler,3`);
  await expect(page.getByText(/2 items found/)).toBeVisible();
  await page.getByRole("button", { name: "Add 2 items" }).click();
  await expect(page.getByRole("button", { name: "Edit BEEF, GROUND 80/20" })).toContainText("par 4 case");

  // add one by hand with a bigger Friday par
  await page.getByRole("button", { name: "+ Item" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("Eggs");
  await page.getByRole("combobox", { name: "Where it's stored" }).selectOption("Cooler");
  await page.getByRole("textbox", { name: /^Par/ }).fill("2");
  await page.getByRole("textbox", { name: /Friday par/ }).fill("3");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: "Edit Eggs" })).toContainText("Fri 3");

  // count
  await page.getByRole("tab", { name: "Count & order" }).click();
  await page.getByRole("textbox", { name: "On hand: BEEF, GROUND 80/20" }).fill("1.5");
  await expect(page.getByTestId("order-BEEF, GROUND 80/20")).toHaveText("3"); // 4 − 1.5 → 3
  await page.getByRole("textbox", { name: "On hand: MILK 1%" }).fill("3");
  await expect(page.getByTestId("order-MILK 1%")).toHaveText("0");
  await page.getByRole("button", { name: "Order one more MILK 1%" }).click(); // one extra this time
  await expect(page.getByTestId("order-MILK 1%")).toHaveText("1");
  await expect(page.getByText("Changed from 0")).toBeVisible();
  await page.getByRole("textbox", { name: "On hand: Eggs" }).fill("2");
  await expect(page.getByTestId("order-Eggs")).toHaveText("0"); // Wednesday's truck: par 2, not Friday's 3

  // review → copy → mark ordered
  await page.getByRole("button", { name: "Review order · 2 items" }).click();
  const sheet = page.getByRole("dialog", { name: /US Foods order/ });
  await expect(sheet.getByRole("list", { name: "Order lines" }).getByRole("listitem")).toHaveCount(2);
  await sheet.getByRole("button", { name: "📋 Copy order" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "US Foods order — for Wed, Dec 30 delivery\n\n3 cases  BEEF, GROUND 80/20 (4/5 LB)  #1234567\n1 case  MILK 1% (4/1 GA)  #7654321\n\n2 items",
  );
  await sheet.getByRole("button", { name: "✓ Mark as ordered" }).click();
  await expect(page.getByText("✓ Ordered — 2 items")).toBeVisible();

  await page.getByRole("tab", { name: "Past orders" }).click();
  await page.locator("summary", { hasText: "Wed, Dec 30" }).click();
  await expect(page.getByText("3 cases").first()).toBeVisible();

  // the Today reminder is gone once ordered; counts survive a reload
  await page.goto("/stann");
  await expect(page.getByRole("link", { name: /Order today for/ })).toHaveCount(0);
  await page.goto("/stann/order");
  await expect(page.getByRole("textbox", { name: "On hand: BEEF, GROUND 80/20" })).toHaveValue("1.5");
});

test("Friday's delivery uses the weekend par; delivery days can be changed", async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 31, 10, 0)); // Thursday — ordering for Friday
  await page.goto("/stann/order");
  await expect(page.getByText(/covers the weekend/)).toBeVisible();
  await page.getByRole("tab", { name: /Items/ }).click();
  await page.getByRole("button", { name: "Start with a sample list" }).click();
  await expect(page.getByRole("button", { name: /^Edit Eggs/ })).toBeVisible();
  await page.getByRole("button", { name: /^Edit Eggs/ }).click();
  await page.getByRole("textbox", { name: /^Par/ }).fill("2");
  await page.getByRole("textbox", { name: /Friday par/ }).fill("4");
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("tab", { name: "Count & order" }).click();
  await page.getByRole("textbox", { name: "On hand: Eggs" }).fill("1");
  await expect(page.getByTestId("order-Eggs")).toHaveText("3"); // Friday par 4 − 1

  // no Friday truck → next delivery Monday, ordered Sunday
  await page.getByRole("tab", { name: /Items/ }).click();
  await page.getByRole("group", { name: "Delivery days" }).getByRole("button", { name: "Fri" }).click();
  await expect(page.getByRole("heading", { name: "Next delivery: Mon, Jan 4" })).toBeVisible();
  await expect(page.getByTestId("order-due")).toHaveText("🛒 Order by Sun, Jan 3");
  // orders due two days ahead instead
  await page.getByRole("combobox", { name: "Order has to go in" }).selectOption("2");
  await expect(page.getByText("So you order on Sat / Mon for the Mon / Wed truck.")).toBeVisible();
});
