/**
 * Pizza ideas — written for this app (no AI, nothing fetched). Amounts are for one
 * 16-inch pizza (8 slices) so a saved idea scales like any recipe. They're starting
 * points: taste, adjust, and check allergens against your product labels.
 */
import { buildCard } from "./parseText";
import type { Recipe } from "./recipes";

export type PizzaTag = "Classic" | "Meaty" | "Veggie" | "Something different" | "Breakfast";
type Ing = [number, string, string];

export interface PizzaIdea {
  id: string;
  name: string;
  tag: PizzaTag;
  /** One line a cook would say about it. */
  pitch: string;
  sauce: Ing;
  cheese: Ing[];
  toppings: Ing[];
  /** After it comes out of the oven (drizzle, fresh herbs…). */
  finish?: Ing[];
  /** Any step that's different from the usual (pre-cook a topping, etc.). */
  extraSteps?: string[];
}

const MOZZ: Ing = [2, "cup", "shredded mozzarella"];
const RED: Ing = [0.75, "cup", "pizza sauce"];

export const PIZZA_IDEAS: PizzaIdea[] = [
  { id: "margherita", name: "Margherita", tag: "Classic", pitch: "Sauce, fresh mozzarella, basil. Simple and always eaten.", sauce: RED, cheese: [[8, "oz", "fresh mozzarella, sliced"], [0.25, "cup", "grated parmesan"]], toppings: [], finish: [[10, "each", "fresh basil leaves"], [1, "tbsp", "olive oil"]] },
  { id: "pepperoni", name: "Pepperoni", tag: "Classic", pitch: "The one everybody asks for.", sauce: RED, cheese: [MOZZ], toppings: [[3, "oz", "sliced pepperoni"]] },
  { id: "supreme", name: "Supreme", tag: "Classic", pitch: "A little of everything.", sauce: RED, cheese: [MOZZ], toppings: [[2, "oz", "sliced pepperoni"], [4, "oz", "cooked Italian sausage, crumbled"], [0.5, "cup", "green bell pepper, diced"], [0.5, "cup", "onion, diced"], [0.5, "cup", "sliced mushrooms"], [0.25, "cup", "sliced black olives"]] },
  { id: "hawaiian", name: "Ham & Pineapple", tag: "Classic", pitch: "Sweet and salty — people either love it or skip it.", sauce: RED, cheese: [MOZZ], toppings: [[4, "oz", "diced ham"], [0.75, "cup", "pineapple tidbits, well drained"]] },
  { id: "cheese", name: "Three Cheese", tag: "Classic", pitch: "Extra cheesy, no toppings to pick off.", sauce: RED, cheese: [[1.5, "cup", "shredded mozzarella"], [0.5, "cup", "shredded provolone"], [0.25, "cup", "grated parmesan"]], toppings: [], finish: [[0.5, "tsp", "dried oregano"]] },
  { id: "sausage-pepper", name: "Sausage, Pepper & Onion", tag: "Meaty", pitch: "Like the sandwich, on a pizza.", sauce: RED, cheese: [MOZZ], toppings: [[6, "oz", "cooked Italian sausage, crumbled"], [0.75, "cup", "bell peppers, thinly sliced"], [0.75, "cup", "onion, thinly sliced"]], extraSteps: ["Sauté the peppers and onion until soft, about 6 minutes, and let them cool a little."] },
  { id: "meat-lovers", name: "Meat Lovers", tag: "Meaty", pitch: "Pepperoni, sausage, ham and bacon.", sauce: RED, cheese: [MOZZ], toppings: [[2, "oz", "sliced pepperoni"], [4, "oz", "cooked Italian sausage, crumbled"], [3, "oz", "diced ham"], [4, "each", "slices cooked bacon, chopped"]] },
  { id: "bbq-chicken", name: "BBQ Chicken", tag: "Meaty", pitch: "BBQ sauce instead of red sauce, red onion, a little cilantro.", sauce: [0.75, "cup", "barbecue sauce"], cheese: [[1.5, "cup", "shredded mozzarella"], [0.5, "cup", "shredded smoked gouda or cheddar"]], toppings: [[1.5, "cup", "cooked chicken, diced"], [0.5, "cup", "red onion, thinly sliced"]], finish: [[2, "tbsp", "chopped cilantro"]], extraSteps: ["Toss the chicken in 2 tablespoons of the barbecue sauce before it goes on."] },
  { id: "buffalo-chicken", name: "Buffalo Chicken", tag: "Meaty", pitch: "Mild buffalo sauce with a ranch drizzle.", sauce: [0.5, "cup", "ranch dressing"], cheese: [MOZZ], toppings: [[1.5, "cup", "cooked chicken, diced"], [0.25, "cup", "buffalo wing sauce"]], finish: [[2, "tbsp", "ranch dressing"], [2, "tbsp", "sliced green onion"]], extraSteps: ["Toss the chicken in the buffalo sauce before it goes on."] },
  { id: "cheeseburger", name: "Cheeseburger", tag: "Meaty", pitch: "Ground beef, cheddar, pickles — ketchup-mustard sauce.", sauce: [0.5, "cup", "ketchup mixed with 2 tbsp yellow mustard"], cheese: [[1, "cup", "shredded mozzarella"], [1, "cup", "shredded cheddar"]], toppings: [[8, "oz", "cooked ground beef, drained"], [0.5, "cup", "onion, diced"]], finish: [[0.5, "cup", "dill pickle chips"], [1, "cup", "shredded lettuce"]] },
  { id: "chicken-bacon-ranch", name: "Chicken Bacon Ranch", tag: "Meaty", pitch: "Ranch base, chicken, bacon.", sauce: [0.5, "cup", "ranch dressing"], cheese: [MOZZ], toppings: [[1.5, "cup", "cooked chicken, diced"], [4, "each", "slices cooked bacon, chopped"]], finish: [[1, "tbsp", "chopped parsley"]] },
  { id: "taco", name: "Taco Pizza", tag: "Something different", pitch: "Refried-bean base, taco beef, cheddar; lettuce and tomato on after.", sauce: [0.75, "cup", "refried beans mixed with 2 tbsp salsa"], cheese: [[1, "cup", "shredded mozzarella"], [1, "cup", "shredded cheddar"]], toppings: [[8, "oz", "cooked taco-seasoned ground beef"]], finish: [[1, "cup", "shredded lettuce"], [0.5, "cup", "diced tomato"], [0.25, "cup", "sour cream"]] },
  { id: "white-garlic", name: "White Garlic & Spinach", tag: "Veggie", pitch: "Garlic oil, ricotta, spinach — no red sauce.", sauce: [2, "tbsp", "olive oil with 2 cloves garlic, minced"], cheese: [[1.5, "cup", "shredded mozzarella"], [0.75, "cup", "ricotta"], [0.25, "cup", "grated parmesan"]], toppings: [[2, "cup", "fresh spinach, chopped"]], extraSteps: ["Spoon small dollops of ricotta over the top before baking."] },
  { id: "veggie", name: "Garden Veggie", tag: "Veggie", pitch: "Peppers, mushrooms, onion, tomato, olives.", sauce: RED, cheese: [MOZZ], toppings: [[0.5, "cup", "green bell pepper, diced"], [0.5, "cup", "sliced mushrooms"], [0.5, "cup", "onion, diced"], [0.5, "cup", "diced tomato"], [0.25, "cup", "sliced black olives"]] },
  { id: "pesto", name: "Pesto, Tomato & Mozzarella", tag: "Veggie", pitch: "Green base, red tomatoes, white cheese.", sauce: [0.5, "cup", "basil pesto"], cheese: [[8, "oz", "fresh mozzarella, sliced"]], toppings: [[2, "each", "Roma tomatoes, thinly sliced"]], finish: [[1, "tbsp", "grated parmesan"]] },
  { id: "mac-cheese", name: "Mac & Cheese Pizza", tag: "Something different", pitch: "Creamy mac on a crust — a crowd favorite.", sauce: [0.25, "cup", "alfredo sauce"], cheese: [[1, "cup", "shredded cheddar"], [0.5, "cup", "shredded mozzarella"]], toppings: [[2, "cup", "cooked macaroni and cheese"]], finish: [[1, "tbsp", "chopped parsley"]] },
  { id: "chicken-alfredo", name: "Chicken Alfredo", tag: "Something different", pitch: "Alfredo sauce, chicken, broccoli.", sauce: [0.75, "cup", "alfredo sauce"], cheese: [MOZZ], toppings: [[1.5, "cup", "cooked chicken, diced"], [1, "cup", "small broccoli florets, steamed"]], finish: [[2, "tbsp", "grated parmesan"]] },
  { id: "philly", name: "Philly Cheesesteak", tag: "Something different", pitch: "Shaved beef, peppers, onions, provolone.", sauce: [2, "tbsp", "olive oil with 1 clove garlic, minced"], cheese: [[1, "cup", "shredded mozzarella"], [1, "cup", "shredded provolone"]], toppings: [[8, "oz", "cooked shaved steak"], [0.75, "cup", "green bell pepper, thinly sliced"], [0.75, "cup", "onion, thinly sliced"]], extraSteps: ["Sauté the peppers and onion until soft, about 6 minutes."] },
  { id: "chicken-parm", name: "Chicken Parm", tag: "Something different", pitch: "Breaded chicken, marinara, extra parmesan.", sauce: RED, cheese: [MOZZ, [0.5, "cup", "grated parmesan"]], toppings: [[1.5, "cup", "cooked breaded chicken tenders, sliced"]], finish: [[1, "tbsp", "chopped basil or parsley"]] },
  { id: "reuben", name: "Reuben Pizza", tag: "Something different", pitch: "Thousand Island, corned beef, sauerkraut, Swiss.", sauce: [0.5, "cup", "Thousand Island dressing"], cheese: [[2, "cup", "shredded Swiss cheese"]], toppings: [[6, "oz", "corned beef, chopped"], [0.75, "cup", "sauerkraut, well drained"]] },
  { id: "breakfast", name: "Breakfast Pizza", tag: "Breakfast", pitch: "Sausage gravy base, scrambled eggs, cheddar.", sauce: [1, "cup", "sausage gravy"], cheese: [[1.5, "cup", "shredded cheddar"]], toppings: [[6, "each", "eggs, softly scrambled"], [4, "each", "slices cooked bacon, chopped"]] },
  { id: "breakfast-ham", name: "Ham, Egg & Cheese", tag: "Breakfast", pitch: "Like the breakfast sandwich.", sauce: [0.25, "cup", "alfredo sauce"], cheese: [[1.5, "cup", "shredded cheddar"]], toppings: [[6, "each", "eggs, softly scrambled"], [4, "oz", "diced ham"]] },
  { id: "dessert-apple", name: "Apple Crisp Dessert Pizza", tag: "Something different", pitch: "Cinnamon apples and crumb topping, icing drizzle.", sauce: [4, "oz", "cream cheese, softened, mixed with 2 tbsp sugar"], cheese: [], toppings: [[2, "cup", "apple pie filling, chopped"], [0.5, "cup", "crumb topping (flour, brown sugar, butter)"]], finish: [[0.25, "cup", "powdered sugar icing"]], extraSteps: ["Bake 10–12 minutes, just until the crust is golden."] },
  { id: "sloppy-joe", name: "Sloppy Joe Pizza", tag: "Something different", pitch: "Uses up sloppy joe mix; cheddar on top.", sauce: [0.25, "cup", "pizza sauce"], cheese: [[1, "cup", "shredded mozzarella"], [1, "cup", "shredded cheddar"]], toppings: [[2, "cup", "sloppy joe meat"]] },
];

export const PIZZA_TAGS: PizzaTag[] = ["Classic", "Meaty", "Veggie", "Something different", "Breakfast"];

/** Turn an idea into a normal recipe card (one 16-inch pizza, 8 slices). */
export function pizzaToRecipe(idea: PizzaIdea): Recipe {
  const ingredients: [number, string, string][] = [[1, "lb", "pizza dough"], idea.sauce, ...idea.cheese, ...idea.toppings, ...(idea.finish ?? [])];
  const steps = [
    "Heat the oven to 475°F (or what your oven and dough call for).",
    ...(idea.extraSteps ?? []),
    "Stretch the dough to a 16-inch round on a greased pan.",
    `Spread the ${idea.sauce[2].replace(/ (mixed )?with .*$/, "").replace(/,.*$/, "")} over the dough, leaving a 1-inch edge.`,
    ...(idea.cheese.length ? ["Sprinkle the cheese evenly over the sauce."] : []),
    ...(idea.toppings.length ? ["Add the toppings in an even layer."] : []),
    "Bake 12–15 minutes, until the crust is golden and the cheese is bubbling.",
    ...(idea.finish?.length ? [`Top with the ${idea.finish.map((f) => f[2].replace(/,.*$/, "")).join(" and ")} after it comes out.`] : []),
    "Let it rest 2 minutes, then cut into 8 slices.",
  ];
  const { importedFrom: _i, ...card } = buildCard({ title: `${idea.name} Pizza`.replace(/Pizza Pizza$/, "Pizza"), servings: 8, prep: 15, total: 30, ingredients, steps, aheadNotes: "", url: "", by: "paste" });
  return { ...card, category: idea.id.startsWith("dessert") ? "Dessert" : idea.tag === "Breakfast" ? "Breakfast" : "Entrée", portionSize: "1 slice" };
}

/** Web searches for a dish (opened in the phone's browser). */
export function searchLinks(dish: string) {
  const q = (s: string) => `https://www.google.com/search?q=${encodeURIComponent(s)}`;
  return {
    web: q(`${dish} recipe`),
    big: q(`${dish} recipe large batch 50 servings`),
  };
}
