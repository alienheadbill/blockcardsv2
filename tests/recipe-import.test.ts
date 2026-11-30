import { describe, expect, it } from "vitest";
import { RECIPE_SCHEMA, SYSTEM_PROMPT, toDraftRecipe, validateUrl } from "@/lib/ai/recipeImport";
import { scaleRecipe } from "@/lib/recipes/recipes";

const good = {
  found: true,
  problem: "",
  name: "Skillet Mac and Cheese",
  category: "Entrée",
  yieldPortions: 6,
  portionSize: "1 cup",
  ingredients: [
    { qty: 8, unit: "oz", name: "elbow macaroni, dry", note: "" },
    { qty: 2, unit: "cup", name: "milk", note: "" },
    { qty: 1, unit: "pinch", name: "salt", note: "to taste" },
  ],
  steps: ["Boil the pasta until just tender, 7 minutes. Drain.", "Whisk milk into the roux until thick."],
  equipment: ["Large pot", "Whisk"],
  activeMinutes: 20,
  totalMinutes: 30,
  aheadNotes: "Make the sauce a day ahead.",
  safetyCheckpoints: ["Check the internal temperature against your facility's standard."],
  allergens: ["Milk", "Wheat/Gluten"],
};

describe("recipe import (AI answer → draft card)", () => {
  it("turns a valid answer into a draft recipe marked as AI-imported", () => {
    const { recipe } = toDraftRecipe(good, "https://example.com/mac");
    expect(recipe).toMatchObject({ name: "Skillet Mac and Cheese", yieldPortions: 6, source: "user", facilityApproved: false, allergensVerified: false });
    expect(recipe.importedFrom).toMatchObject({ url: "https://example.com/mac", by: "ai" });
    expect(recipe.ingredients[2]).toMatchObject({ qty: 1, unit: "pinch", name: "salt", note: "to taste" });
    // scales like any other recipe
    expect(scaleRecipe(recipe, 48).ingredients[0]!.display).toBe("4 lb");
  });

  it("reports the AI's own explanation when there's no recipe", () => {
    expect(() => toDraftRecipe({ ...good, found: false, problem: "That page is a video with no written recipe." }, "https://x.com")).toThrow(/video with no written recipe/);
  });

  it("refuses broken answers instead of saving junk", () => {
    expect(() => toDraftRecipe({ ...good, name: " " }, "https://x.com")).toThrow(/without a name/);
    expect(() => toDraftRecipe({ ...good, ingredients: [] }, "https://x.com")).toThrow(/No ingredients/);
    expect(() => toDraftRecipe({ ...good, steps: [] }, "https://x.com")).toThrow(/No steps/);
    expect(() => toDraftRecipe({ ...good, ingredients: [{ qty: 1, unit: "handful", name: "basil", note: "" }] }, "https://x.com")).toThrow(/unreadable/);
    expect(() => toDraftRecipe({ ...good, ingredients: [{ qty: -2, unit: "cup", name: "milk", note: "" }] }, "https://x.com")).toThrow(/unreadable/);
    expect(() => toDraftRecipe(null, "https://x.com")).toThrow();
  });

  it("falls back sensibly on odd yields and categories", () => {
    const { recipe } = toDraftRecipe({ ...good, yieldPortions: 0, category: "Weird" }, "https://x.com");
    expect(recipe.yieldPortions).toBe(4);
    expect(recipe.category).toBe("Other");
  });

  it("only accepts web links", () => {
    expect(validateUrl(" https://www.example.com/recipe ")).toBe("https://www.example.com/recipe");
    expect(() => validateUrl("chicken pot pie")).toThrow(/full link/);
    expect(() => validateUrl("javascript:alert(1)")).toThrow(/web link/);
  });

  it("schema and prompt hold the house rules", () => {
    expect([...RECIPE_SCHEMA.required].sort()).toEqual(Object.keys(RECIPE_SCHEMA.properties).sort());
    expect(SYSTEM_PROMPT).toMatch(/never convert between them/);
    expect(SYSTEM_PROMPT).toMatch(/Don't scale it/);
  });
});
