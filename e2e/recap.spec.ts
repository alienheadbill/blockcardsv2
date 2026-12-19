/** Monthly recap: counts and requests for the month, week by week (with the rotation week). */
import { expect, test } from "@playwright/test";

test("monthly recap adds up the month's counts and requests", async ({ page }) => {
  // count Mon 11/16 dinner (rotation week 2): 2 frittata, 1 pot pie + a request
  await page.goto("/stann/counts?date=2026-11-16&meal=dinner");
  await page.getByRole("button", { name: /Start counting dinner/ }).click();
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: /^Count one Vegetable Frittata\. Now/ }).click();
    await page.waitForTimeout(320);
  }
  await page.getByRole("button", { name: /^Count one Chicken Pot Pie, Puréed level 4/ }).click();
  for (const [room, item] of [["Demo 101", "Grilled cheese"], ["Demo 102", "Grilled cheese"]]) {
    await page.getByRole("button", { name: "+ Request" }).click();
    await page.getByRole("textbox", { name: "Room" }).fill(room!);
    await page.getByLabel("Requested item").fill(item!);
    await page.getByRole("button", { name: "Add request" }).click();
  }

  await page.goto("/stann/reports?date=2026-11-20");
  await page.getByRole("link", { name: /Monthly recap/ }).click();
  await expect(page.getByRole("heading", { name: /November 2026/ })).toBeVisible();
  await expect(page.getByTestId("recap-meals")).toHaveText("3");
  await expect(page.getByTestId("recap-requests")).toHaveText("2");
  const month = page.getByRole("list", { name: "Ordered the month" });
  await expect(month.getByRole("listitem").first()).toContainText("2Vegetable Frittata");
  await expect(month.getByRole("listitem").nth(1)).toContainText("1 Puréed");
  const reqs = page.getByRole("list", { name: "Requests the month" });
  await expect(reqs).toContainText("2 requests · 2 people");
  await reqs.getByText("Grilled cheese").click();
  await expect(reqs.getByText("Demo 101 — 1")).toBeVisible();

  // the week is labelled with its rotation week and is open because it has data
  const wk = page.locator("details", { hasText: "Week 2" }).first();
  await expect(wk).toContainText("Nov 15 – Nov 21");
  await expect(wk).toHaveAttribute("open", "");
  // day by day: Monday shows dinner's numbers and the requests; Tuesday shows nothing
  const mon = wk.getByRole("listitem", { name: "Mon, Nov 16" });
  await expect(mon).toContainText("2Vegetable Frittata");
  await expect(mon).toContainText("1 Puréed");
  await expect(mon).toContainText("Requests: 2 Grilled cheese (Demo 101, Demo 102)");
  await expect(wk.getByRole("listitem", { name: "Tue, Nov 17" })).toContainText("—");
  await wk.getByText("Week totals ▾").click();
  await expect(wk.getByRole("list", { name: "Ordered this week" })).toContainText("Chicken Pot Pie");

  // other months / meals
  await page.getByRole("button", { name: "Lunch" }).click();
  await expect(page.getByTestId("recap-meals")).toHaveText("0");
  await page.getByRole("button", { name: "All meals" }).click();
  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(page.getByRole("heading", { name: /October 2026/ })).toBeVisible();
  await expect(page.getByText(/Nothing counted or requested in October 2026/)).toBeVisible();

  // CSV download
  await page.getByRole("button", { name: "Next month" }).click();
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV" }).click();
  const file = await (await dl).path();
  const text = require("fs").readFileSync(file, "utf8");
  expect(text).toContain('"2026-11 (month)","Request","Grilled cheese","2","2","Demo 101: 1; Demo 102: 1"');
});
