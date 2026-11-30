/** Import a recipe from a link — with Anthropic's API faked (no real key or network in tests). */
import { expect, test, type Route } from "@playwright/test";

const RECIPE = {
  found: true,
  problem: "",
  name: "Skillet Mac and Cheese",
  category: "Entrée",
  yieldPortions: 6,
  portionSize: "1 cup",
  ingredients: [
    { qty: 8, unit: "oz", name: "elbow macaroni, dry", note: "" },
    { qty: 2, unit: "cup", name: "milk", note: "" },
  ],
  steps: ["Boil the pasta until just tender, 7 minutes.", "Stir in the cheese sauce."],
  equipment: ["Large pot"],
  activeMinutes: 20,
  totalMinutes: 30,
  aheadNotes: "",
  safetyCheckpoints: [],
  allergens: ["Milk", "Wheat/Gluten"],
};

function message(content: unknown[], stop_reason: string) {
  return { id: "msg_test", type: "message", role: "assistant", model: "claude-opus-5-5", content, stop_reason, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 } };
}

test("paste a link → AI rewrites it → cook checks and saves; key stays out of backups", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const requests: { body: Record<string, unknown>; headers: Record<string, string> }[] = [];
  await page.route("https://api.anthropic.com/**", async (route: Route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    requests.push({ body, headers: await route.request().allHeaders() });
    // first call: the server-side fetch loop pauses; second call: the finished card
    const reply =
      requests.length === 1
        ? message([{ type: "server_tool_use", id: "srvtoolu_1", name: "web_fetch", input: { url: "https://example.com/mac" } }], "pause_turn")
        : message([{ type: "text", text: JSON.stringify(RECIPE) }], "end_turn");
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(reply) });
  });

  await page.goto("/home");
  await page.getByRole("button", { name: "🔗 Import a recipe from a link" }).click();
  const sheet = page.getByRole("dialog", { name: "Import a recipe from a link" });
  await expect(sheet.getByRole("button", { name: "Import recipe" })).toBeDisabled(); // no key yet
  await sheet.getByLabel("Anthropic API key").fill("not-a-key");
  await sheet.getByRole("button", { name: "Save key" }).click();
  await expect(sheet.getByText(/doesn't look like an Anthropic API key/)).toBeVisible();
  await sheet.getByLabel("Anthropic API key").fill("sk-ant-api03-TESTKEY-abcdefghijklmnopqrstuvwxyz");
  await sheet.getByRole("button", { name: "Save key" }).click();
  await expect(sheet.getByText("✓ API key saved on this phone")).toBeVisible();

  await sheet.getByLabel("Recipe link").fill("https://example.com/mac");
  await sheet.getByRole("button", { name: "Import recipe" }).click();

  // the draft opens in the editor for checking — not saved yet
  const editor = page.getByRole("dialog", { name: "Check imported recipe" });
  await expect(editor.getByText(/Rewritten by AI from/)).toBeVisible();
  await expect(editor.getByRole("textbox", { name: "Name", exact: true })).toHaveValue("Skillet Mac and Cheese");
  await expect(editor.getByRole("textbox", { name: /Ingredients/ })).toHaveValue(/8 oz elbow macaroni, dry/);

  // what was sent: the default model, web fetch, the link, the key header for direct browser use
  expect(requests).toHaveLength(2);
  const first = requests[0]!;
  expect(first.body.model).toBe("claude-opus-5-5");
  expect(JSON.stringify(first.body.tools)).toContain("web_fetch_20260209");
  expect(JSON.stringify(first.body.messages)).toContain("https://example.com/mac");
  // SDK 1.x sends the key as a bearer token
  expect(first.headers["authorization"]).toBe("Bearer sk-ant-api03-TESTKEY-abcdefghijklmnopqrstuvwxyz");
  expect(first.headers["anthropic-dangerous-direct-browser-access"]).toBe("true");
  // the paused turn is sent back so the server resumes
  expect(JSON.stringify(requests[1]!.body.messages)).toContain("srvtoolu_1");

  await editor.getByRole("button", { name: "Save recipe" }).click();
  await page.getByRole("button", { name: /Skillet Mac and Cheese/ }).click();
  await expect(page.getByText(/Imported with AI from/)).toBeVisible();
  await expect(page.getByRole("link", { name: "example.com" })).toHaveAttribute("href", "https://example.com/mac");

  // the API key never leaves with the data
  await page.goto("/home/pantry");
  await page.getByRole("button", { name: "Copy my data" }).last().click();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Skillet Mac and Cheese");
  expect(copied).not.toContain("sk-ant-");
});

test("a page without a recipe shows the AI's reason and saves nothing", async ({ page }) => {
  await page.route("https://api.anthropic.com/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(message([{ type: "text", text: JSON.stringify({ ...RECIPE, found: false, problem: "That page is a video with no written recipe." }) }], "end_turn")),
    }),
  );
  await page.goto("/home");
  await page.evaluate(() => localStorage.setItem("kitchen-blockcards:anthropic-api-key", "sk-ant-api03-TESTKEY-abcdefghijklmnopqrstuvwxyz"));
  await page.getByRole("button", { name: "🔗 Import a recipe from a link" }).click();
  const sheet = page.getByRole("dialog", { name: "Import a recipe from a link" });
  await sheet.getByLabel("Recipe link").fill("https://example.com/video");
  await sheet.getByRole("button", { name: "Import recipe" }).click();
  await expect(sheet.getByText("That page is a video with no written recipe.")).toBeVisible();
});

test("a rejected key gets a plain explanation", async ({ page }) => {
  await page.route("https://api.anthropic.com/**", (route) =>
    route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } }) }),
  );
  await page.goto("/home");
  await page.evaluate(() => localStorage.setItem("kitchen-blockcards:anthropic-api-key", "sk-ant-api03-TESTKEY-abcdefghijklmnopqrstuvwxyz"));
  await page.getByRole("button", { name: "🔗 Import a recipe from a link" }).click();
  const sheet = page.getByRole("dialog", { name: "Import a recipe from a link" });
  await sheet.getByLabel("Recipe link").fill("https://example.com/mac");
  await sheet.getByRole("button", { name: "Import recipe" }).click();
  await expect(sheet.getByText("Your API key was rejected. Check it in the import box.")).toBeVisible();
});
