import { describe, expect, it } from "vitest";
import { isUnmeasured, parseIngredient } from "@/lib/recipes/parseText";
import { makeRecipe, scaleRecipe } from "@/lib/recipes/recipes";

// typed by the cook into the recipe editor, exactly as written
const LINES = `3-4 Zucchini
2-3 Summer Squash
2-3 Acorn Squash
1-2 Celery Stalk
1-2 Onions
3 Carrots
Half/Half 1/2 Gal
2-3 Bay Leaf
1 gal Chicken Broth
1/2 pound butter
Black pepper
White pepper
Nutmeg
Ginger
A dash of sage
A dash of turmeric`.split("\n");

describe("ingredients written the way a cook writes them", () => {
  it("reads every line", () => {
    const got = LINES.map((l) => parseIngredient(l));
    expect(got.map((p) => [p!.qty, p!.unit, p!.name, p!.note ?? ""])).toEqual([
      [3, "each", "zucchini", "3–4"],
      [2, "each", "summer squash", "2–3"],
      [2, "each", "acorn squash", "2–3"],
      [1, "each", "celery stalk", "1–2"],
      [1, "each", "onions", "1–2"],
      [3, "each", "carrots", ""],
      [0.5, "gal", "half/half", ""],
      [2, "each", "bay leaf", "2–3"],
      [1, "gal", "chicken broth", ""],
      [0.5, "lb", "butter", ""],
      [1, "pinch", "black pepper", "to taste"],
      [1, "pinch", "white pepper", "to taste"],
      [1, "pinch", "nutmeg", "to taste"],
      [1, "pinch", "ginger", "to taste"],
      [1, "pinch", "sage", "a dash"],
      [1, "pinch", "turmeric", "a dash"],
    ]);
  });

  it("seasonings without amounts don't scale", () => {
    const ings = LINES.map((l) => parseIngredient(l)!).map((p) => [p.qty, p.unit, p.name, p.note] as [number, string, string, string?]);
    const r = makeRecipe({ name: "Squash Soup", category: "Soup", yieldPortions: 10, portionSize: "1 cup", ingredients: ings, steps: ["Puree soup."], equipment: [], activeMinutes: 15, totalMinutes: 60, aheadNotes: "", safetyCheckpoints: [], allergens: [], source: "user" });
    const scaled = scaleRecipe(r, 50).ingredients;
    expect(isUnmeasured(scaled.find((i) => i.name === "nutmeg")!)).toBe(true);
    expect(isUnmeasured(scaled.find((i) => i.name === "sage")!)).toBe(true);
    expect(isUnmeasured(scaled.find((i) => i.name === "butter")!)).toBe(false);
    expect(scaled.find((i) => i.name === "chicken broth")!.qty).toBe(5);
    expect(scaled.find((i) => i.name === "zucchini")!.display).toBe("15–20");
    expect(scaled.find((i) => i.name === "zucchini")!.note).toBeUndefined();
    expect(scaled.find((i) => i.name === "carrots")!.display).toBe("15 each");
  });

  it("other everyday ways of writing amounts", () => {
    expect(parseIngredient("Chicken broth - 2 qt")).toMatchObject({ qty: 2, unit: "qt", name: "chicken broth" });
    expect(parseIngredient("Salt, to taste")).toMatchObject({ unit: "pinch", name: "salt", note: "to taste" });
    expect(parseIngredient("Cooking spray")).toMatchObject({ unit: "pinch", note: "as needed" });
    expect(parseIngredient("BBQ sauce 1 cup")).toMatchObject({ qty: 1, unit: "cup", name: "BBQ sauce" });
  });
});
