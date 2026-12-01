import { describe, expect, it } from "vitest";
import { parseIngredient, parseRecipeText } from "@/lib/recipes/parseText";
import { scaleRecipe } from "@/lib/recipes/recipes";

const WEBSITE_COPY = `Jump to Recipe
Print Recipe
Easy Chicken Pot Pie
4.8 from 212 reviews
Prep Time: 20 minutes
Cook Time: 35 minutes
Total Time: 55 minutes
Servings: 6
Course: Main

Ingredients
For the filling:
▢ ⅓ cup butter
▢ 1 ½ cups diced onion
▢ 2 cloves garlic, minced
▢ ⅓ cup all-purpose flour
▢ 1 (14.5 oz) can chicken broth
▢ 2/3 cup milk
▢ 2 ½ cups cooked chicken, shredded
▢ 1 cup frozen peas
▢ Salt and pepper to taste
For the topping:
▢ 1 refrigerated pie crust
▢ 1 large egg, beaten

Instructions
1. Preheat the oven to 400°F.
2. Melt the butter in a large skillet over medium heat. Add the onion and cook until soft, about 5 minutes.
3. Stir in the flour and cook 1 minute, then whisk in the broth and milk until thick.
4. Add the chicken and peas, season, and pour into a 9x13 baking dish.
5. Top with the crust, brush with egg and bake 30 to 35 minutes until golden. Check the internal temperature.

Notes
Make ahead: the filling keeps 2 days in the refrigerator.
Nutrition
Calories: 420`;

describe("paste a recipe (no AI)", () => {
  it("sorts a typical website copy into a card", () => {
    const { recipe, warnings } = parseRecipeText(WEBSITE_COPY, "https://example.com/pot-pie");
    expect(recipe.name).toBe("Easy Chicken Pot Pie");
    expect(recipe.yieldPortions).toBe(6);
    expect(recipe.activeMinutes).toBe(20);
    expect(recipe.totalMinutes).toBe(55);
    expect(recipe.category).toBe("Entrée");
    const ing = recipe.ingredients.map((i) => [i.qty, i.unit, i.name, i.note ?? ""]);
    expect(ing).toEqual([
      [1 / 3, "cup", "butter", "for the filling"],
      [1.5, "cup", "diced onion", "for the filling"],
      [2, "clove", "garlic, minced", "for the filling"],
      [1 / 3, "cup", "all-purpose flour", "for the filling"],
      [1, "can", "chicken broth", "14.5 oz; for the filling"],
      [2 / 3, "cup", "milk", "for the filling"],
      [2.5, "cup", "cooked chicken, shredded", "for the filling"],
      [1, "cup", "frozen peas", "for the filling"],
      [1, "pinch", "salt and pepper", "to taste; for the filling"],
      [1, "each", "refrigerated pie crust", "for the topping"],
      [1, "each", "egg, beaten", "for the topping"],
    ]);
    // house style: one action per step (two-sentence steps are split; wording unchanged)
    expect(recipe.steps).toEqual([
      "Preheat the oven to 400°F.",
      "Melt the butter in a large skillet over medium heat.",
      "Add the onion and cook until soft, about 5 minutes.",
      "Stir in the flour and cook 1 minute, then whisk in the broth and milk until thick.",
      "Add the chicken and peas, season, and pour into a 9x13 baking dish.",
      "Top with the crust, brush with egg and bake 30 to 35 minutes until golden.",
      "Check the internal temperature.",
    ]);
    expect(recipe.equipment).toEqual(expect.arrayContaining(["Oven", "Skillet", "Baking dish", "Whisk"]));
    expect(recipe.allergens).toEqual(["Milk", "Egg", "Wheat/Gluten"]);
    expect(recipe.safetyCheckpoints[0]).toMatch(/internal temperature/);
    expect(recipe.aheadNotes).toMatch(/filling keeps 2 days/);
    expect(recipe.importedFrom).toMatchObject({ url: "https://example.com/pot-pie", by: "paste" });
    expect(recipe.facilityApproved).toBe(false);
    expect(warnings).toEqual([]);
    // and it scales like every other recipe
    expect(scaleRecipe(recipe, 48).ingredients.find((i) => i.name === "frozen peas")!.display).toBe("2 qt");
  });

  it("reads tricky ingredient lines", () => {
    expect(parseIngredient("1 stick unsalted butter, softened")).toMatchObject({ qty: 0.5, unit: "cup", name: "unsalted butter, softened" });
    expect(parseIngredient("2 sticks butter")).toMatchObject({ qty: 1, unit: "cup", name: "butter" });
    expect(parseIngredient("1-3/4 cups sliced carrots")).toMatchObject({ qty: 1.75, unit: "cup", name: "sliced carrots" });
    expect(parseIngredient("4-5 cups chicken stock")).toMatchObject({ qty: 4, unit: "cup", name: "chicken stock", note: "4–5" });
    expect(parseIngredient("2 Tbsp. olive oil")).toMatchObject({ qty: 2, unit: "tbsp", name: "olive oil" });
    expect(parseIngredient("1 t salt")).toMatchObject({ qty: 1, unit: "tsp" });
    expect(parseIngredient("1 T sugar")).toMatchObject({ qty: 1, unit: "tbsp" });
    expect(parseIngredient("8 fluid ounces cream")).toMatchObject({ qty: 8, unit: "fl oz", name: "cream" });
    expect(parseIngredient("1.5 lbs ground beef")).toMatchObject({ qty: 1.5, unit: "lb", name: "ground beef" });
    expect(parseIngredient("500 g pasta")).toMatchObject({ qty: 500, unit: "g", name: "pasta" });
    expect(parseIngredient("3 eggs")).toMatchObject({ qty: 3, unit: "each", name: "eggs" });
    expect(parseIngredient("2 onions, diced")).toMatchObject({ qty: 2, unit: "each", name: "onions, diced" });
    expect(parseIngredient("Cooking spray")).toMatchObject({ qty: 1, unit: "pinch", name: "cooking spray", note: "as needed" });
  });

  it("guesses when there are no headings, and says so", () => {
    const { recipe, warnings } = parseRecipeText(`Quick Rice
2 cups long grain rice
4 cups water
1 tsp salt
Bring the water and salt to a boil in a saucepan.
Stir in the rice, cover, and simmer 18 minutes until the water is absorbed.`);
    expect(recipe.name).toBe("Quick Rice");
    expect(recipe.ingredients.map((i) => i.name)).toEqual(["long grain rice", "water", "salt"]);
    expect(recipe.steps).toHaveLength(2);
    expect(warnings.join(" ")).toMatch(/No “Ingredients” heading/);
    expect(warnings.join(" ")).toMatch(/Servings weren't found/);
  });

  it("refuses text that isn't a recipe", () => {
    expect(() => parseRecipeText("hello")).toThrow(/whole recipe/);
    expect(() => parseRecipeText("Ingredients\nInstructions\nStir well.")).toThrow(/ingredients/);
  });
});
