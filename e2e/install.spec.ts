/** "Get the app" page: phone-specific steps, QR code, share link. */
import { devices, expect, test } from "@playwright/test";

test("iPhone visitors get Safari → Add to Home Screen steps, a QR code and a link", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("link", { name: /Get the app on your phone/ }).click();
  await expect(page.getByRole("heading", { name: "Get the app on your phone" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "iPhone" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Add to Home Screen")).toBeVisible();
  const qr = page.getByRole("img", { name: "QR code that opens this page" });
  await expect(qr).toBeVisible();
  expect(await qr.evaluate((img: HTMLImageElement) => img.naturalWidth > 0)).toBe(true);
  await page.getByRole("button", { name: "Copy link" }).click();
  await expect(page.getByRole("button", { name: "✓ Link copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/install\/$/);
  await page.getByRole("tab", { name: "Android" }).click();
  await expect(page.getByText(/Install app/).first()).toBeVisible();
});

test.describe("on Android", () => {
  test.use({ userAgent: devices["Pixel 7"].userAgent });
  test("Android visitors see the Android steps first", async ({ page }) => {
    await page.goto("/install");
    await expect(page.getByRole("tab", { name: "Android" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("region", { name: "Android steps" })).toBeVisible();
  });
});
