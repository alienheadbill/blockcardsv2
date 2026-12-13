/** Serving mode: full screen count + requests for the service, screen kept awake. */
import { expect, test } from "@playwright/test";

const Q = "?date=2026-11-16&meal=dinner";

test("serving mode shows the count and requests and keeps the screen on", async ({ page }) => {
  // stand-in for the phone's Screen Wake Lock so we can see it's asked for (and asked again after the app is hidden)
  await page.addInitScript(() => {
    const w = window as unknown as { wakeRequests: number; wakeReleased: number };
    w.wakeRequests = 0;
    w.wakeReleased = 0;
    Object.defineProperty(navigator, "wakeLock", {
      value: {
        request: async () => {
          w.wakeRequests++;
          const t = new EventTarget() as EventTarget & { release: () => Promise<void>; released: boolean };
          t.released = false;
          t.release = async () => {
            w.wakeReleased++;
            t.released = true;
            t.dispatchEvent(new Event("release"));
          };
          return t;
        },
      },
    });
  });

  // count: 3 frittata, 2 pot pie (one puréed), plus a "no biscuit"
  await page.goto(`/stann/counts${Q}`);
  await page.getByRole("button", { name: /Start counting dinner/ }).click();
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: /^Count one Vegetable Frittata\. Now/ }).click();
    await page.waitForTimeout(320);
  }
  await page.getByRole("button", { name: /^Count one Chicken Pot Pie\. Now/ }).click();
  await page.getByRole("button", { name: /^Count one Chicken Pot Pie, Puréed level 4/ }).click();
  await page.getByRole("button", { name: "+ No biscuit – Chicken Pot Pie" }).click();
  // a request
  await page.getByRole("button", { name: "+ Request" }).click();
  await page.getByRole("textbox", { name: "Room" }).fill("Demo 104");
  await page.getByRole("radio", { name: "Left side" }).click();
  await page.getByLabel("Requested item").fill("Grilled cheese");
  await page.getByRole("button", { name: "Add request" }).click();
  await page.getByRole("button", { name: "Review & finish" }).click();
  await page.getByRole("button", { name: "Mark count complete" }).click();

  await page.getByRole("link", { name: "🍽 Serving mode" }).click();
  const serve = page.getByRole("main", { name: "Serving mode" });
  await expect(serve.getByTestId("serve-total")).toHaveText("5");
  await expect(serve.getByTestId("serve-box-Vegetable Frittata")).toContainText("3");
  const potPie = serve.getByTestId("serve-box-Chicken Pot Pie");
  await expect(potPie).toContainText("2");
  await expect(potPie).toContainText("1 Puréed");
  await expect(serve.getByRole("list", { name: "Add-ons and changes" })).toContainText("1 × No biscuit – Chicken Pot Pie");
  await expect(page.getByTestId("wake-state")).toHaveText("☀︎ Screen stays on");
  expect(await page.evaluate(() => (window as unknown as { wakeRequests: number }).wakeRequests)).toBeGreaterThanOrEqual(1);

  // tick the request off; it stays ticked
  const req = serve.getByRole("checkbox", { name: /^Demo 104L: Grilled cheese/ });
  await req.click();
  await expect(serve.getByRole("checkbox", { name: "Demo 104L: Grilled cheese — served" })).toBeChecked();
  await expect(serve.getByTestId("served-progress")).toHaveText("1 of 1 out");

  // phone locked / app switched → lock is dropped; coming back asks again
  const before = await page.evaluate(() => (window as unknown as { wakeRequests: number }).wakeRequests);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => page.evaluate(() => (window as unknown as { wakeRequests: number }).wakeRequests)).toBeGreaterThan(before);

  // Done leaves serving mode and lets the screen sleep again
  await page.getByRole("button", { name: "Done" }).click();
  await expect(serve).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => (window as unknown as { wakeReleased: number }).wakeReleased)).toBeGreaterThanOrEqual(1);
});

test("serving mode on a phone that can't keep the screen on says so", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "wakeLock", { value: undefined }));
  await page.goto(`/stann/serve${Q}`);
  await expect(page.getByTestId("wake-state")).toHaveText("⚠ This phone can't keep the screen on");
  await expect(page.getByText(/No count for dinner yet/)).toBeVisible();
  await expect(page.getByText(/Auto-Lock/)).toBeVisible();
});

test("the same dish is grouped together with how many are left", async ({ page }) => {
  await page.goto(`/stann/counts${Q}`);
  await page.getByRole("button", { name: /Start counting dinner/ }).click();
  for (const [room, item] of [["Demo 101", "Grilled cheese"], ["Demo 102", "Ham sandwich"], ["Demo 103", "grilled cheese"], ["Demo 104", "Grilled Cheese "]]) {
    await page.getByRole("button", { name: "+ Request" }).click();
    await page.getByRole("textbox", { name: "Room" }).fill(room!);
    await page.getByLabel("Requested item").fill(item!);
    await page.getByRole("button", { name: "Add request" }).click();
  }
  await page.goto(`/stann/serve${Q}`);
  const group = page.getByRole("group", { name: "3 × Grilled cheese" });
  await expect(group.getByRole("checkbox")).toHaveCount(3);
  await expect(group.getByRole("heading")).toContainText("3 left");
  await group.getByRole("checkbox").first().click();
  await expect(group.getByRole("heading")).toContainText("2 left");
  await expect(page.getByRole("group", { name: "Other requests" }).getByRole("checkbox")).toHaveCount(1);
  // grouped dishes come before the one-offs
  const order = await page.getByRole("region", { name: "Requests" }).getByRole("checkbox").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")!.split(":")[0]));
  expect(order).toEqual(["Demo 101", "Demo 103", "Demo 104", "Demo 102"]);
});
