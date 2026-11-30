/** Prep list on Today, Home Screen launch, and moving data Safari → Home Screen app. */
import { expect, test } from "@playwright/test";

test("prep list on Today, Home Screen icon reopens the workspace, data moves between copies", async ({ browser, page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);

  // Prep list right on Today
  await page.goto("/stann");
  const prep = page.getByRole("region", { name: /^Prep list/ });
  await prep.getByRole("textbox", { name: "New prep task" }).fill("Pull biscuits");
  await prep.getByRole("button", { name: "Add", exact: true }).click();
  await prep.getByRole("checkbox", { name: "Mark done: Pull biscuits" }).click();
  await expect(prep.getByRole("checkbox", { name: "Mark not done: Pull biscuits" })).toBeVisible();

  // Opening from the Home Screen icon goes straight back to St. Ann
  await page.goto("/?launch=app");
  await expect(page).toHaveURL(/\/stann\/?$/);

  // In "Safari" on an iPhone (this emulated browser isn't standalone) the note explains the separate copies
  await expect(page.getByText("Use the Home Screen app to keep your prep list")).toBeVisible();
  await page.getByRole("button", { name: "Copy my data" }).first().click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(JSON.parse(copied).kind).toBe("full");

  // A separate copy of the app (its own storage, like the Home Screen app) starts empty…
  const other = await browser.newContext({ ...test.info().project.use });
  const home = await other.newPage();
  await home.goto("/stann");
  await expect(home.getByRole("region", { name: /^Prep list/ }).getByText("Pull biscuits")).toHaveCount(0);
  // …until the data is pasted in
  await home.goto("/stann/reports");
  await home.getByRole("button", { name: "Paste my data" }).click();
  await home.getByRole("textbox", { name: "Pasted data" }).fill(copied);
  home.once("dialog", (d) => d.accept());
  await home.getByRole("button", { name: "Use pasted text" }).click();
  await expect(home.getByText("Data moved in ✓")).toBeVisible();
  await home.goto("/stann");
  await expect(home.getByRole("region", { name: /^Prep list/ }).getByText("Pull biscuits")).toBeVisible();

  // garbage is refused without touching data
  await home.goto("/stann/reports");
  await home.getByRole("button", { name: "Paste my data" }).click();
  await home.getByRole("textbox", { name: "Pasted data" }).fill("hello");
  await home.getByRole("button", { name: "Use pasted text" }).click();
  await expect(home.getByText(/isn't valid JSON/)).toBeVisible();
  await other.close();
});

test("time clock link adds a Clock in / out button that only opens the link", async ({ page }) => {
  await page.goto("/stann");
  await expect(page.getByRole("link", { name: /Clock in \/ out/ })).toHaveCount(0);
  await page.goto("/stann/reports");
  const field = page.getByRole("textbox", { name: "Time clock link" });
  await field.fill("javascript:alert(1)");
  await page.getByRole("button", { name: "Save time clock link" }).click();
  await expect(page.getByText("Use a link that starts with https://")).toBeVisible();
  await field.fill("https://example.com/timeclock");
  await page.getByRole("button", { name: "Save time clock link" }).click();
  await page.goto("/stann");
  const btn = page.getByRole("link", { name: /Clock in \/ out/ });
  await expect(btn).toHaveAttribute("href", "https://example.com/timeclock");
  await expect(btn).toHaveAttribute("target", "_blank");
});
