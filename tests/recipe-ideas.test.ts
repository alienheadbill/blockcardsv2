import { describe, expect, it } from "vitest";
import { recipeFor } from "@/lib/recipes/find";
import { PIZZA_IDEAS, pizzaToRecipe, searchLinks } from "@/lib/recipes/pizzaIdeas";
import { scaleRecipe } from "@/lib/recipes/recipes";
import { initialState } from "@/lib/state/model";
import * as ops from "@/lib/state/ops";

describe("pizza ideas", () => {
  it("every idea becomes a valid, saveable, scalable card", () => {
    expect(new Set(PIZZA_IDEAS.map((p) => p.id)).size).toBe(PIZZA_IDEAS.length);
    let s = initialState();
    for (const idea of PIZZA_IDEAS) {
      const r = pizzaToRecipe(idea);
      expect(r.name).toMatch(/Pizza$/);
      expect(r.name).not.toMatch(/Pizza Pizza/);
      expect(r).toMatchObject({ yieldPortions: 8, portionSize: "1 slice" });
      expect(r.ingredients[0]).toMatchObject({ qty: 1, unit: "lb", name: "pizza dough" });
      expect(r.steps.at(-1)).toBe("Let it rest 2 minutes, then cut into 8 slices.");
      expect(r.allergens).toContain("Wheat/Gluten"); // the dough
      expect(r.importedFrom).toBeUndefined();
      expect(() => scaleRecipe(r, 48)).not.toThrow();
      s = ops.saveRecipe(s, "stann", r, "test");
    }
    expect(s.workspaces.stann.recipes.filter((r) => /Pizza$/.test(r.name)).length).toBeGreaterThanOrEqual(PIZZA_IDEAS.length);
  });

  it("reads naturally", () => {
    const m = pizzaToRecipe(PIZZA_IDEAS.find((p) => p.id === "margherita")!);
    expect(m.name).toBe("Margherita Pizza");
    expect(m.steps).toContain("Spread the pizza sauce over the dough, leaving a 1-inch edge.");
    expect(m.steps).toContain("Top with the fresh basil leaves and olive oil after it comes out.");
    expect(m.allergens).toEqual(expect.arrayContaining(["Milk", "Wheat/Gluten"]));
    const w = pizzaToRecipe(PIZZA_IDEAS.find((p) => p.id === "white-garlic")!);
    expect(w.steps).toContain("Spread the olive oil over the dough, leaving a 1-inch edge.");
    expect(pizzaToRecipe(PIZZA_IDEAS.find((p) => p.id === "breakfast")!)).toMatchObject({ name: "Breakfast Pizza", category: "Breakfast" });
    expect(pizzaToRecipe(PIZZA_IDEAS.find((p) => p.id === "dessert-apple")!).category).toBe("Dessert");
  });
});

describe("finding recipes for the menu", () => {
  const recipes = [{ name: "Chicken Potpie" }, { name: "Best Sloppy Joes Recipe" }].map((x, i) => ({ id: String(i), ...x })) as never[];
  it("matches a dish to a saved recipe loosely", () => {
    expect(recipeFor(recipes, "Chicken Pot Pie")).toMatchObject({ name: "Chicken Potpie" });
    expect(recipeFor(recipes, "Sloppy Joes")).toMatchObject({ name: "Best Sloppy Joes Recipe" });
    expect(recipeFor(recipes, "Beef Stew")).toBeUndefined();
  });
  it("search links stay in the phone's browser", () => {
    expect(searchLinks("Chicken Pot Pie")).toEqual({
      web: "https://www.google.com/search?q=Chicken%20Pot%20Pie%20recipe",
      big: "https://www.google.com/search?q=Chicken%20Pot%20Pie%20recipe%20large%20batch%2050%20servings",
    });
  });
});
