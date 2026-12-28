import { describe, expect, it } from "vitest";
import { readShared } from "@/lib/recipes/fromPage";
import { joinWrapped } from "@/lib/recipes/parseText";

// What iPhone Live Text copies from a photo of a (made-up) recipe card: lines broken at the edge of the card
const PHOTO = `Baked Ziti
Serves 8
Prep time 15 min Total time 1 hr
INGREDIENTS
1 lb ziti pasta
1 lb ground beef or Italian
sausage
1 jar (24 oz) marinara
sauce
2 cups shredded mozzarella
1⁄2 cup grated parmesan
salt and pepper
DIRECTIONS
Heat the oven to 375°F. Boil the ziti until just
tender and drain.
Brown the beef in a large skillet, breaking it
up as it cooks. Drain the fat and stir in the
marinara.
Toss the pasta with the sauce and half the
mozzarella. Spread in a 9x13 pan and top with the rest of the
cheese and the parmesan.
Bake 25 minutes, until bubbling.`;

describe("recipes from a photo", () => {
  it("sorts photo text into a card, joining broken lines", () => {
    const r = readShared("", PHOTO);
    expect(r.kind).toBe("recipe");
    if (r.kind !== "recipe") return;
    const x = r.recipe;
    expect(x).toMatchObject({ name: "Baked Ziti", yieldPortions: 8, activeMinutes: 15, totalMinutes: 60 });
    expect(x.ingredients.map((i) => [i.qty, i.unit, i.name])).toEqual([
      [1, "lb", "ziti pasta"],
      [1, "lb", "ground beef or Italian sausage"],
      [1, "each", "jar marinara sauce"],
      [2, "cup", "shredded mozzarella"],
      [0.5, "cup", "grated parmesan"],
      [1, "pinch", "salt and pepper"],
    ]);
    expect(x.steps).toEqual([
      "Heat the oven to 375°F.",
      "Boil the ziti until just tender and drain.",
      "Brown the beef in a large skillet, breaking it up as it cooks.",
      "Drain the fat and stir in the marinara.",
      "Toss the pasta with the sauce and half the mozzarella.",
      "Spread in a 9x13 pan and top with the rest of the cheese and the parmesan.",
      "Bake 25 minutes, until bubbling.",
    ]);
    expect(x.allergens).toEqual(expect.arrayContaining(["Milk", "Wheat/Gluten"]));
  });

  it("joins only real continuations", () => {
    // steps: lowercase = continuation; your own one-line steps without periods stay as they are
    expect(joinWrapped(["Add squash and zucchini", "Add chicken broth", "Bring to a boil for 5-10", "min"], false)).toEqual(["Add squash and zucchini", "Add chicken broth", "Bring to a boil for 5-10 min"]);
    expect(joinWrapped(["Stir in the toma-", "toes"], false)).toEqual(["Stir in the tomatoes"]);
    // ingredients: a lowercase line is its own ingredient unless the line before is clearly unfinished
    expect(joinWrapped(["1 onion", "salt and pepper"], true)).toEqual(["1 onion", "salt and pepper"]);
    expect(joinWrapped(["2 cups broth, low", "sodium"], true)).toEqual(["2 cups broth, low sodium"]);
    expect(joinWrapped(["1 lb beef", "black pepper"], true)).toEqual(["1 lb beef", "black pepper"]);
    expect(joinWrapped(["2 cups broth,", "low sodium", "1 tsp salt"], true)).toEqual(["2 cups broth, low sodium", "1 tsp salt"]);
  });
});
