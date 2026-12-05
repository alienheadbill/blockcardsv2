import type { Recipe } from "./recipes";

/** "The Best Chicken Pot Pie Recipe!" → "chicken pot pie" */
export const normDish = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z ]/g, " ")
    .replace(/\b(the|and|with|w|recipe|homemade|easy|best)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** A saved recipe that looks like this dish ("Chicken Pot Pie" ↔ "Chicken Potpie"). */
export function recipeFor<R extends Pick<Recipe, "name">>(recipes: R[], dish: string): R | undefined {
  const d = normDish(dish).replace(/ /g, "");
  if (!d) return undefined;
  return recipes.find((r) => {
    const n = normDish(r.name).replace(/ /g, "");
    return n.includes(d) || d.includes(n);
  });
}
