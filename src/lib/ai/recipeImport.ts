/**
 * "Import a recipe from a link": Claude fetches the page (server-side web fetch, so
 * no browser cross-site limits), reads the recipe and rewrites it as a Kitchen
 * Blockcards card. The result is a DRAFT — the cook reviews it before saving.
 *
 * Runs in the browser with the cook's own API key (see key.ts).
 */
import { nowISO } from "../ids";
import { makeRecipe, type Recipe } from "../recipes/recipes";
import { ALL_UNITS } from "../recipes/units";

export const IMPORT_MODEL = "claude-opus-5-5";

const CATEGORIES = ["Entrée", "Soup", "Side", "Dessert", "Breakfast", "Salad", "Sandwich", "Sauce", "Bread", "Drink", "Other"];

/** JSON schema the answer must follow (structured outputs). */
export const RECIPE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "found",
    "problem",
    "name",
    "category",
    "yieldPortions",
    "portionSize",
    "ingredients",
    "steps",
    "equipment",
    "activeMinutes",
    "totalMinutes",
    "aheadNotes",
    "safetyCheckpoints",
    "allergens",
  ],
  properties: {
    found: { type: "boolean", description: "true if the page has a recipe you could read" },
    problem: { type: "string", description: "if found is false: short plain explanation for the cook; otherwise empty" },
    name: { type: "string" },
    category: { type: "string", enum: CATEGORIES },
    yieldPortions: { type: "number", description: "servings the recipe makes as written" },
    portionSize: { type: "string", description: 'e.g. "1 cup", "1 piece", "4 oz"' },
    ingredients: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["qty", "unit", "name", "note"],
        properties: {
          qty: { type: "number", description: "decimal amount, e.g. 0.5 for 1/2" },
          unit: { type: "string", enum: ALL_UNITS },
          name: { type: "string", description: "ingredient, lower case, prep after a comma: 'onion, diced'" },
          note: { type: "string", description: "optional extra like 'to taste' or 'about 2 medium'; empty if none" },
        },
      },
    },
    steps: { type: "array", items: { type: "string" } },
    equipment: { type: "array", items: { type: "string" } },
    activeMinutes: { type: "integer" },
    totalMinutes: { type: "integer" },
    aheadNotes: { type: "string" },
    safetyCheckpoints: { type: "array", items: { type: "string" } },
    allergens: { type: "array", items: { type: "string" } },
  },
} as const;

export const SYSTEM_PROMPT = `You turn recipes from web pages into recipe cards for Kitchen Blockcards, an app used by a working cook in a nursing-home kitchen who cooks for 40–60 people and also uses it at home.

Fetch the page with the web_fetch tool, find the recipe, and write the card.

House style:
- Steps are short, numbered actions a busy cook can follow at a glance: imperative voice, one main action per step, with the cue that tells them it's done (time, color, texture). Put prep (chopping, measuring, preheating) first. Write the steps in your own words; don't copy the page's prose or stories.
- Keep the recipe's own ingredients, amounts and yield exactly as written. Don't scale it, substitute, or "improve" it — the app scales recipes itself.
- Convert fractions to decimals (1 1/2 → 1.5). Use only the allowed units. Keep weights as weights and volumes as volumes — never convert between them. Counted things use "each" (or "clove", "slice", "can", "pkg"). For "to taste" or "a pinch", use qty 1 with unit "pinch" and put "to taste" in the note.
- aheadNotes: what can be made or prepped ahead and how to hold it. Leave empty if nothing.
- equipment: the pans, tools and appliances needed.
- safetyCheckpoints: practical checks only (e.g. "Check the internal temperature against your facility's standard and log it", "Cool leftovers quickly"). If you mention a temperature, say it's a common guideline to verify, not a rule.
- allergens: the major allergens in the ingredients (milk, egg, wheat/gluten, soy, peanuts, tree nuts, fish, shellfish, sesame). The cook verifies these against product labels.
- If the page can't be fetched or has no recipe, set found to false, explain why in problem in one sentence, and fill the other fields with empty values.`;

export interface ImportedDraft {
  recipe: Recipe;
  sourceUrl: string;
}

export function validateUrl(raw: string): string {
  const url = raw.trim();
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    throw new Error("Paste the full link, starting with https://");
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error("Paste a web link (https://…)");
  return u.toString();
}

/** Turn the model's JSON into a draft recipe, checking everything the app relies on. */
export function toDraftRecipe(json: unknown, sourceUrl: string): ImportedDraft {
  const j = json as Record<string, unknown>;
  if (!j || typeof j !== "object") throw new Error("The AI's answer couldn't be read. Try again.");
  if (j.found !== true) throw new Error(typeof j.problem === "string" && j.problem.trim() ? j.problem.trim() : "Couldn't find a recipe on that page.");
  const name = String(j.name ?? "").trim();
  if (!name) throw new Error("The recipe came back without a name. Try again.");
  const yieldPortions = Number(j.yieldPortions);
  const rawIngredients = Array.isArray(j.ingredients) ? j.ingredients : [];
  const ingredients: [number, string, string, string?][] = [];
  for (const i of rawIngredients as Record<string, unknown>[]) {
    const qty = Number(i.qty);
    const unit = String(i.unit ?? "");
    const ingName = String(i.name ?? "").trim();
    if (!ingName) continue;
    if (!Number.isFinite(qty) || qty < 0 || !ALL_UNITS.includes(unit)) throw new Error(`An ingredient came back unreadable (${ingName}). Try again.`);
    const note = String(i.note ?? "").trim();
    ingredients.push(note ? [qty, unit, ingName, note] : [qty, unit, ingName]);
  }
  if (!ingredients.length) throw new Error("No ingredients were found on that page.");
  const list = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : []);
  const steps = list(j.steps);
  if (!steps.length) throw new Error("No steps were found on that page.");
  const recipe = makeRecipe({
    name,
    category: CATEGORIES.includes(String(j.category)) ? String(j.category) : "Other",
    yieldPortions: Number.isFinite(yieldPortions) && yieldPortions > 0 ? yieldPortions : 4,
    portionSize: String(j.portionSize ?? "").trim() || "1 portion",
    ingredients,
    steps,
    equipment: list(j.equipment),
    activeMinutes: Math.max(0, Math.round(Number(j.activeMinutes) || 0)),
    totalMinutes: Math.max(0, Math.round(Number(j.totalMinutes) || 0)),
    aheadNotes: String(j.aheadNotes ?? "").trim(),
    safetyCheckpoints: list(j.safetyCheckpoints),
    allergens: list(j.allergens),
    source: "user",
  });
  return { recipe: { ...recipe, importedFrom: { url: sourceUrl, at: nowISO(), by: "ai" } }, sourceUrl };
}

/** Friendly message for anything that goes wrong talking to the API. */
async function explain(error: unknown): Promise<Error> {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  if (error instanceof Anthropic.AuthenticationError) return new Error("Your API key was rejected. Check it in the import box.");
  if (error instanceof Anthropic.PermissionDeniedError) return new Error("This API key isn't allowed to do that. Check your Anthropic account.");
  if (error instanceof Anthropic.RateLimitError) return new Error("Too many requests right now — wait a minute and try again.");
  if (error instanceof Anthropic.BadRequestError) {
    return new Error(/credit|billing|balance/i.test(error.message) ? "Your Anthropic account is out of credit. Add credit at console.anthropic.com." : `The request was refused: ${error.message}`);
  }
  if (error instanceof Anthropic.APIUserAbortError) return new Error("Import cancelled.");
  if (error instanceof Anthropic.APIConnectionError) return new Error("Couldn't reach the AI — check your internet connection.");
  if (error instanceof Anthropic.APIError) return new Error(`The AI service had a problem (${error.status ?? "?"}). Try again in a moment.`);
  return error instanceof Error ? error : new Error("Something went wrong.");
}

/** Fetch + rewrite a recipe. Throws a friendly Error on any problem. */
export async function importRecipeFromUrl(rawUrl: string, apiKey: string, signal?: AbortSignal): Promise<ImportedDraft> {
  const url = validateUrl(rawUrl);
  if (!apiKey) throw new Error("Add your Anthropic API key first.");
  // Loaded only when someone imports, so the rest of the app stays small.
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  // The key is the cook's own and lives only on this phone; the browser talks to Anthropic directly.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });

  const messages: import("@anthropic-ai/sdk").default.Beta.BetaMessageParam[] = [
    { role: "user", content: `Recipe page: ${url}\n\nFetch this page and turn its recipe into a card.` },
  ];
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const response = await client.beta.messages.create(
        {
          model: IMPORT_MODEL,
          max_tokens: 16000,
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          system: SYSTEM_PROMPT,
          tools: [{ type: "web_fetch_20260209", name: "web_fetch", max_uses: 3, max_content_tokens: 40000 }],
          output_config: { effort: "medium", format: { type: "json_schema", schema: RECIPE_SCHEMA as unknown as Record<string, unknown> } },
          messages,
        },
        { signal },
      );
      if (response.stop_reason === "pause_turn") {
        // the server-side fetch loop paused — send the turn back and it resumes
        messages.push({ role: "assistant", content: response.content });
        continue;
      }
      if (response.stop_reason === "refusal") throw new Error("The AI declined to read that page.");
      if (response.stop_reason === "max_tokens") throw new Error("That recipe was too long to finish. Try a page with just the recipe.");
      const text = [...response.content].reverse().find((b) => b.type === "text");
      if (!text || text.type !== "text") throw new Error("The AI didn't send a recipe back. Try again.");
      let parsed: unknown;
      try {
        parsed = JSON.parse(text.text);
      } catch {
        throw new Error("The AI's answer couldn't be read. Try again.");
      }
      return toDraftRecipe(parsed, url);
    }
    throw new Error("The page took too long to read. Try again.");
  } catch (e) {
    throw await explain(e);
  }
}
