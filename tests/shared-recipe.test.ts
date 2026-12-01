import { describe, expect, it } from "vitest";
import { decodeEntities, isoMinutes, readShared, recipeFromJsonLd, servingsFrom } from "@/lib/recipes/fromPage";
import { houseStyleSteps } from "@/lib/recipes/parseText";

// Made-up page in the shape real recipe sites use (schema.org Recipe inside an @graph)
const PAGE = `<!doctype html><html><head>
<title>Grandma&#39;s Beef Stew | Some Recipe Site</title>
<link rel="canonical" href="https://recipes.example.com/beef-stew/">
<script type="application/ld+json">{ "this is": "broken json", }</script>
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[
 {"@type":"WebPage","name":"Beef Stew page"},
 {"@type":["Recipe"],"name":"Grandma&#39;s Beef Stew","recipeYield":["6","6 servings"],
  "prepTime":"PT20M","cookTime":"PT2H","totalTime":"PT2H20M",
  "recipeIngredient":["2 lbs beef chuck, cut in 1-inch cubes","1/4 cup flour","3 tablespoons vegetable oil","4 cups beef broth","1-1/2 cups sliced carrots","Salt &amp; pepper, to taste"],
  "recipeInstructions":[
   {"@type":"HowToSection","name":"Brown the beef","itemListElement":[
     {"@type":"HowToStep","text":"Toss the beef with the flour. Heat the oil in a Dutch oven over medium-high heat."},
     {"@type":"HowToStep","text":"Brown the beef in batches, about 5 minutes per batch."}]},
   {"@type":"HowToSection","name":"Simmer","itemListElement":[
     {"@type":"HowToStep","text":"Add the broth and carrots. Bring to a boil, then cover and simmer 2 hours until tender. Season."}]}
  ]}
]}</script></head><body><nav>Home Recipes</nav><h1>Grandma's Beef Stew</h1></body></html>`;

describe("reading a shared recipe page", () => {
  it("reads the hidden recipe copy (JSON-LD) and builds a card", () => {
    const r = readShared(PAGE, "");
    expect(r.kind).toBe("recipe");
    if (r.kind !== "recipe") return;
    const x = r.recipe;
    expect(x).toMatchObject({ name: "Grandma's Beef Stew", yieldPortions: 6, activeMinutes: 20, totalMinutes: 140, category: "Soup" });
    expect(x.importedFrom).toMatchObject({ url: "https://recipes.example.com/beef-stew/", by: "share" });
    expect(x.ingredients.map((i) => [i.qty, i.unit, i.name])).toEqual([
      [2, "lb", "beef chuck, cut in 1-inch cubes"],
      [0.25, "cup", "flour"],
      [3, "tbsp", "vegetable oil"],
      [4, "cup", "beef broth"],
      [1.5, "cup", "sliced carrots"],
      [1, "pinch", "salt & pepper"],
    ]);
    // sections kept, one action per step, wording unchanged
    expect(x.steps).toEqual([
      "Brown the beef: Toss the beef with the flour.",
      "Heat the oil in a Dutch oven over medium-high heat.",
      "Brown the beef in batches, about 5 minutes per batch.",
      "Simmer: Add the broth and carrots.",
      "Bring to a boil, then cover and simmer 2 hours until tender. Season.",
    ]);
    expect(x.equipment).toContain("Stock pot");
    expect(x.allergens).toEqual(["Wheat/Gluten"]);
    expect(x.safetyCheckpoints).toHaveLength(1);
  });

  it("handles the other shapes sites use", () => {
    const simple = `<script type="application/ld+json">{"@type":"Recipe","name":"Rice","recipeYield":"4 servings","recipeIngredient":["2 cups rice","4 cups water"],"recipeInstructions":"<p>Boil the water.</p><p>Add the rice and simmer 18 minutes.</p>","url":"https://x.example/rice"}</script>`;
    const r = recipeFromJsonLd(simple);
    expect(r?.steps).toEqual(["Boil the water.", "Add the rice and simmer 18 minutes."]);
    expect(r?.yieldPortions).toBe(4);
    expect(r?.importedFrom?.url).toBe("https://x.example/rice");
    const strings = `<script type="application/ld+json">[{"@type":"Recipe","name":"Toast","recipeIngredient":["2 slices bread"],"recipeInstructions":["Toast the bread.","Butter it."]}]</script>`;
    expect(recipeFromJsonLd(strings)?.steps).toEqual(["Toast the bread.", "Butter it."]);
  });

  it("falls back to the page's text when there's no hidden recipe", () => {
    const html = `<html><body><h1>Quick Slaw</h1><p>Serves 4</p><h2>Ingredients</h2><ul><li>4 cups shredded cabbage</li><li>1/2 cup mayonnaise</li><li>1 tbsp vinegar</li></ul><h2>Instructions</h2><ol><li>Mix everything in a bowl.</li><li>Chill 30 minutes.</li></ol><script>tracking()</script></body></html>`;
    const r = readShared(html, "");
    expect(r.kind).toBe("recipe");
    if (r.kind === "recipe") {
      expect(r.recipe.name).toBe("Quick Slaw");
      expect(r.recipe.ingredients).toHaveLength(3);
      expect(r.recipe.allergens).toContain("Egg");
      expect(r.recipe.importedFrom?.by).toBe("share");
    }
  });

  it("a page with no hidden recipe copy: skips site junk, finds the name, times split over lines", () => {
    const text = `Skip to content
Home
Recipes
About
Leftover Turkey Soup
Prep Time
10
minutes
Cook Time
45
minutes
Total Time
55
minutes
Servings 6
Ingredients
2 tablespoons olive oil
1 yellow onion, diced (approximately 1 cup)
6 cups turkey broth
1 cup long grain rice
2 cups cooked turkey, cubed
Instructions
In a large pot over medium heat, add the olive oil.
Cook until softened, stirring occasionally (about 8-10 minutes).
Add broth and rice and simmer 20 minutes. Add the turkey.`;
    const asText = readShared("", text);
    expect(asText.kind).toBe("recipe");
    if (asText.kind === "recipe") {
      expect(asText.recipe).toMatchObject({ name: "Leftover Turkey Soup", category: "Soup", yieldPortions: 6, activeMinutes: 10, totalMinutes: 55 });
    }
    const html = `<html><head><title>Leftover Turkey Soup Recipe - A Blog</title></head><body><a href="#main">Skip to content</a><nav>Home</nav><h1>Easy Leftover Turkey Soup</h1>
<div class="wprm-recipe-name">Leftover Turkey Soup</div>${text.split("\n").slice(5).map((l) => `<p>${l}</p>`).join("")}</body></html>`;
    const asHtml = readShared(html, "");
    expect(asHtml.kind === "recipe" && asHtml.recipe.name).toBe("Leftover Turkey Soup");
    expect(asHtml.kind === "recipe" && asHtml.recipe.activeMinutes).toBe(10);
  });

  it("tells a bare link and junk apart from a recipe", () => {
    expect(readShared("", "https://www.example.com/recipe/123")).toEqual({ kind: "link-only", url: "https://www.example.com/recipe/123" });
    expect(readShared("", "")).toEqual({ kind: "nothing" });
    expect(readShared("", "hello there")).toEqual({ kind: "nothing" });
    // page source handed over as plain text works too
    expect(readShared("", PAGE).kind).toBe("recipe");
  });

  it("small helpers", () => {
    expect(isoMinutes("PT1H15M")).toBe(75);
    expect(isoMinutes("PT01H15M")).toBe(75);
    expect(isoMinutes("P0DT45M")).toBe(45);
    expect(isoMinutes(undefined)).toBe(0);
    expect(servingsFrom("2 potpies (8 servings each)")).toBe(16);
    expect(servingsFrom(["8", "8 servings"])).toBe(8);
    expect(servingsFrom("Makes 12 muffins")).toBe(12);
    expect(decodeEntities("Mac &amp; Cheese &#8211; 350&deg;F &frac12; cup")).toBe("Mac & Cheese – 350°F ½ cup");
    expect(houseStyleSteps(["Preheat oven to 350°F. Grease a 9x13 baking pan well. Drain.", "2. stir well"])).toEqual(["Preheat oven to 350°F.", "Grease a 9x13 baking pan well. Drain.", "Stir well."]);
  });
});
