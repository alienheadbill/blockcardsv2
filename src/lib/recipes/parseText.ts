/**
 * Turn a recipe copied from a web page (or typed out) into a recipe card.
 * Runs entirely on the phone — no AI, no internet, no cost.
 *
 * It finds the title, servings, times, the ingredient list (amount + unit + name)
 * and the steps, then fills in equipment and allergens to check. The result is a
 * DRAFT the cook reviews in the editor before saving.
 */
import { makeRecipe, type Recipe } from "./recipes";

export interface ParsedRecipe {
  recipe: Recipe;
  /** Things worth a second look, in plain words. */
  warnings: string[];
}

const FRACTIONS: Record<string, string> = {
  "½": " 1/2",
  "⅓": " 1/3",
  "⅔": " 2/3",
  "¼": " 1/4",
  "¾": " 3/4",
  "⅛": " 1/8",
  "⅜": " 3/8",
  "⅝": " 5/8",
  "⅞": " 7/8",
  "⅕": " 1/5",
  "⅙": " 1/6",
};

/** unit words as they appear on recipe sites → the app's units */
const UNIT_WORDS: [RegExp, string][] = [
  [/^(fl\.?\s*oz\.?|fluid\s+ounces?)$/i, "fl oz"],
  [/^(cups?|c\.?)$/i, "cup"],
  [/^(tablespoons?|tbsps?\.?|tbs\.?|tbl\.?|T)$/, "tbsp"],
  [/^(Tablespoons?|TBSP|Tbsp\.?|Tbs\.?)$/, "tbsp"],
  [/^(teaspoons?|tsps?\.?|t)$/, "tsp"],
  [/^(Teaspoons?|TSP|Tsp\.?)$/, "tsp"],
  [/^(ounces?|oz\.?)$/i, "oz"],
  [/^(pounds?|lbs?\.?)$/i, "lb"],
  [/^(grams?|g|gr)$/i, "g"],
  [/^(kilograms?|kgs?)$/i, "kg"],
  [/^(milliliters?|millilitres?|mls?)$/i, "ml"],
  [/^(liters?|litres?|l)$/i, "L"],
  [/^(quarts?|qts?\.?)$/i, "qt"],
  [/^(pints?|pts?\.?)$/i, "pt"],
  [/^(gallons?|gals?\.?)$/i, "gal"],
  [/^(cloves?)$/i, "clove"],
  [/^(cans?|tins?)$/i, "can"],
  [/^(slices?)$/i, "slice"],
  [/^(pinch(es)?|dash(es)?)$/i, "pinch"],
  [/^(packages?|pkgs?\.?|packets?|boxes|box|bags?)$/i, "pkg"],
  [/^(bunch(es)?)$/i, "bunch"],
  [/^(pieces?|pcs?|large|medium|small|whole|each|ea\.?|eggs?)$/i, "each"],
];

function toUnit(word: string): string | null {
  const w = word.trim();
  for (const [re, u] of UNIT_WORDS) if (re.test(w)) return u;
  return null;
}

/** "1 1/2" → 1.5, "3/4" → 0.75, "2.5" → 2.5 */
function num(s: string): number {
  return s
    .trim()
    .split(/\s+/)
    .reduce((sum, part) => {
      if (part.includes("/")) {
        const [a, b] = part.split("/").map(Number);
        return sum + (b ? a! / b : 0);
      }
      return sum + Number(part);
    }, 0);
}

const QTY = String.raw`(\d+\s+\d+\/\d+|\d+\/\d+|\d*\.\d+|\d+)`;
const QTY_RE = new RegExp(String.raw`^${QTY}(?:\s*(?:-|–|—|to)\s*${QTY})?\s*`);

export interface ParsedIngredient {
  qty: number;
  unit: string;
  name: string;
  note?: string;
}

/** Read one ingredient line, e.g. "1 ½ cups shredded cheddar (about 6 oz), divided". */
/** Words that mean "no real measurement": "a dash of sage", "nutmeg, to taste". */
const UNMEASURED =
  /(to taste|as needed|for serving|for garnish|optional|a dash|a pinch|a sprinkle|a splash|a handful|a little)/i;
const SEASONING =
  /\b(salt|pepper|nutmeg|ginger|sage|turmeric|cinnamon|paprika|cumin|oregano|thyme|basil|garlic powder|onion powder|parsley|rosemary|seasoning|spices?|chili powder|cayenne|allspice|dill|bay leaf|herbs?|mustard powder|celery salt|old bay|mrs\.? dash)\b/i;

/** "Chicken Broth" / "Half/Half" (typed in Title Case) → "chicken broth"; leaves "BBQ sauce", "iPhone" alone. */
function tidyName(name: string): string {
  if (/^[A-Z][a-z]+(?:[\s/&-]+[A-Z]?[a-z]+)*$/.test(name))
    return name.toLowerCase();
  return /^[A-Z][A-Z]/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);
}

/** Is this ingredient written without a real amount ("to taste", "a dash")? Those don't scale. */
export function isUnmeasured(i: { unit: string; note?: string }): boolean {
  return (
    i.unit === "pinch" &&
    !!i.note &&
    new RegExp(`^${UNMEASURED.source}`, "i").test(i.note)
  );
}

export function parseIngredient(line: string): ParsedIngredient | null {
  let s = line.trim().replace(/(\d)-(\d+\/\d+)/g, "$1 $2"); // "1-3/4 cups" is 1 3/4, not a range
  if (!s) return null;
  // "A dash of sage", "a pinch of nutmeg"
  const loose = s.match(
    /^(a|an|one)\s+(dash|pinch|sprinkle|splash|handful|little)\s+(?:of\s+)?(.+)$/i,
  );
  if (loose)
    return {
      qty: 1,
      unit: "pinch",
      name: tidyName(loose[3]!.trim()),
      note: `a ${loose[2]!.toLowerCase()}`,
    };
  // amount written after the name: "Half/Half 1/2 Gal", "Chicken broth - 1 gal"
  if (!QTY_RE.test(s)) {
    const tail = s.match(
      new RegExp(
        String.raw`^(.*?[A-Za-z)].*?)[\s,:-]+(${QTY.slice(1, -1)}(?:\s*(?:-|–|to)\s*${QTY.slice(1, -1)})?)\s*([A-Za-z.]+(?:\s+oz)?)?\.?$`,
      ),
    );
    if (tail && (!tail[3] || toUnit(tail[3])))
      s = `${tail[2]} ${tail[3] ?? ""} ${tail[1]!.trim()}`
        .replace(/\s+/g, " ")
        .trim();
  }
  const notes: string[] = [];
  // pull out parentheticals: "(14.5 oz)", "(about 2 medium)"
  s = s.replace(/\(([^)]*)\)/g, (_, inner: string) => {
    if (inner.trim()) notes.push(inner.trim());
    return " ";
  });
  s = s.replace(/\s+/g, " ").trim();

  const m = s.match(QTY_RE);
  if (!m) {
    // no amount: "salt and pepper to taste", "cooking spray"
    const name = s
      .replace(new RegExp(String.raw`,?\s*${UNMEASURED.source}\.?$`, "i"), "")
      .trim();
    const n = name || s;
    const why =
      s.match(UNMEASURED)?.[1]?.toLowerCase() ??
      (SEASONING.test(n) ? "to taste" : "as needed");
    return {
      qty: 1,
      unit: "pinch",
      name: tidyName(n),
      note: [why, ...notes].join("; "),
    };
  }
  let qty = num(m[1]!);
  if (m[2]) notes.unshift(`${m[1]!.trim()}–${m[2]!.trim()}`);
  let rest = s.slice(m[0].length).trim();

  // unit: try two words ("fl oz", "fluid ounces") then one
  let unit = "each";
  const words = rest.split(" ");
  const two = words.length > 2 ? words.slice(0, 2).join(" ") : "";
  if (two && toUnit(two)) {
    unit = toUnit(two)!;
    rest = words.slice(2).join(" ");
  } else if (words.length > 1 && toUnit(words[0]!)) {
    unit = toUnit(words[0]!)!;
    // "3 eggs" / "2 large eggs": the egg is the ingredient, so keep the word
    if (!/^eggs?$/i.test(words[0]!)) rest = words.slice(1).join(" ");
  }
  rest = rest.replace(/^of\s+/i, "").trim();

  // "1 stick butter" — a stick is 1/2 cup of butter
  const stick = rest.match(/^sticks?\s+(.*)$/i);
  if (stick && /butter|margarine/i.test(stick[1]!)) {
    qty = qty * 0.5;
    unit = "cup";
    rest = stick[1]!;
    notes.push(`${m[1]!.trim()} stick${qty === 0.5 ? "" : "s"}`);
  }

  const name = rest
    .replace(/\s+/g, " ")
    .replace(/^[-–,]\s*/, "")
    .trim();
  if (!name) return null;
  return {
    qty,
    unit,
    name: tidyName(name),
    ...(notes.length ? { note: notes.join("; ") } : {}),
  };
}

const ING_HEAD = /^(ingredients?|you('|’)?ll need|what you need)\b[\s:]*$/i;
const STEP_HEAD =
  /^(instructions?|directions?|method|preparation|steps|how to make( it)?|procedure)\b[\s:]*$/i;
const END_HEAD =
  /^(notes?|tips?|nutrition( facts| information)?|storage|faq|reviews?|comments?|equipment)\b[\s:]*$/i;
const JUNK =
  /^(print( recipe)?|pin( recipe)?|jump to recipe|save( recipe)?|rate (this )?recipe|share|advertisement|ad|video|watch|servings?\s*$|\d+\s*(reviews?|ratings?|comments?)|course:|cuisine:|keyword:|author:|calories:|https?:\/\/\S+)$/i;
const STEP_NUM = /^(step\s*)?\d+[.)]\s*|^step\s*\d+\s*:?\s*/i;

/**
 * "Prep Time: 15 mins", or a label with the number on the next line(s) ("Prep Time" / "10" / "minutes").
 * Only a line that starts with the label (or says "<label> time") counts, so a step like
 * "Cook until softened, 8-10 minutes" isn't read as the cook time.
 */
function minutesFrom(text: string, word: "prep" | "cook" | "total"): number {
  const lines = text.split("\n").map((l) => l.trim());
  const label = new RegExp(
    `^${word}(aration)?(\\s*time)?\\b|\\b${word}\\s*time\\b`,
    "i",
  );
  const i = lines.findIndex((l) => label.test(l));
  if (i < 0) return 0;
  const joined = lines.slice(i, i + 3).join(" ");
  const m = joined.match(label)!;
  let rest = joined.slice((m.index ?? 0) + m[0].length);
  const next = rest.search(
    /\b(prep|cook|total|servings?|serves|yields?|course|cuisine|ingredients)\b/i,
  );
  if (next >= 0) rest = rest.slice(0, next);
  const h = rest.match(/(\d+)\s*(hours?|hrs?|h)\b/i);
  const mi = rest.match(/(\d+)\s*(minutes?|mins?|m)\b/i);
  return (h ? Number(h[1]) * 60 : 0) + (mi ? Number(mi[1]) : 0);
}

/** Lines at the top of a web page that are never the recipe's name. */
const TITLE_JUNK =
  /^(skip to (main )?content|skip to (the )?recipe|jump to (recipe|video)|menu|search|home|about( me| us)?|contact( us)?|recipes|blog|shop|subscribe|newsletter|log ?in|sign (in|up)|close|toggle navigation|main navigation|primary menu|cookie|privacy|accept|this post may contain affiliate links.*|posted on .*|published .*|updated .*|by [a-z .]+|leave a comment|\d+ comments?)$/i;

const ALLERGENS: [string, RegExp][] = [
  [
    "Milk",
    /\b(milk|cheese|cheddar|mozzarella|parmesan|ricotta|butter|cream|yogurt|buttermilk|half-and-half|whey)\b/i,
  ],
  ["Egg", /\beggs?\b|mayonnaise|\bmayo\b/i],
  [
    "Wheat/Gluten",
    /\b(flour|bread|dough|pie crust|pizza crust|breadcrumbs?|panko|pasta|macaroni|noodles?|tortillas?|crackers?|biscuits?|couscous|barley|soy sauce|wheat)\b/i,
  ],
  ["Soy", /\b(soy|tofu|edamame|miso)\b/i],
  ["Peanuts", /\bpeanuts?\b/i],
  [
    "Tree nuts",
    /\b(almonds?|walnuts?|pecans?|cashews?|pistachios?|hazelnuts?|macadamia)\b/i,
  ],
  [
    "Fish",
    /\b(fish|salmon|tuna|cod|haddock|tilapia|anchov(y|ies)|worcestershire)\b/i,
  ],
  [
    "Shellfish",
    /\b(shrimp|crab|lobster|clams?|mussels?|scallops?|oysters?)\b/i,
  ],
  ["Sesame", /\b(sesame|tahini)\b/i],
];

const EQUIPMENT: [string, RegExp][] = [
  ["Oven", /\b(oven|bake|roast|broil)\b/i],
  [
    "Stovetop",
    /\b(stove|medium heat|high heat|low heat|simmer|boil|saut[eé])\b/i,
  ],
  ["Skillet", /\b(skillet|frying pan|saut[eé] pan)\b/i],
  ["Saucepan", /\bsauce ?pan\b/i],
  ["Stock pot", /\b(stock ?pot|large pot|dutch oven)\b/i],
  ["Sheet pan", /\b(sheet pan|baking sheet|cookie sheet)\b/i],
  [
    "Baking dish",
    /\b(baking dish|casserole dish|9x13|hotel pan|loaf pan|muffin (tin|pan))\b/i,
  ],
  ["Mixing bowl", /\bbowl\b/i],
  ["Whisk", /\bwhisk\b/i],
  ["Blender / food processor", /\b(blender|food processor|immersion)\b/i],
  ["Mixer", /\bmixer\b/i],
  ["Thermometer", /\bthermometer\b|internal temperature/i],
];

function guessCategory(title: string, ingredients: string): string {
  const t = title.toLowerCase();
  if (/\b(soup|chowder|stew|chili|bisque)\b/.test(t)) return "Soup";
  if (/\b(salad|slaw)\b/.test(t)) return "Salad";
  if (/\b(sandwich|burger|wrap|panini|sub)\b/.test(t)) return "Sandwich";
  // savory meats beat dessert words: "Chicken Pot Pie", "Shepherd's Pie" are entrées
  if (
    /\b(chicken|turkey|beef|pork|ham|sausage|fish|salmon|shrimp|meat|lamb|shepherd)/.test(
      `${t} ${ingredients.toLowerCase()}`,
    ) &&
    !/\b(cookies?|brownies?|cake)\b/.test(t)
  )
    return "Entrée";
  if (
    /\b(cake|cookies?|pie|brownies?|pudding|cobbler|crisp|bars?|frosting|dessert)\b/.test(
      t,
    )
  )
    return "Dessert";
  if (
    /\b(pancakes?|waffles?|omelet|frittata|breakfast|french toast|granola)\b/.test(
      t,
    )
  )
    return "Breakfast";
  if (/\b(salad|slaw)\b/.test(t)) return "Salad";
  if (/\b(sandwich|burger|wrap|panini|sub)\b/.test(t)) return "Sandwich";
  if (/\b(bread|muffins?|biscuits?|rolls?|scones?)\b/.test(t)) return "Bread";
  if (/\b(sauce|gravy|dressing|marinade)\b/.test(t)) return "Sauce";
  if (/\b(potatoes|rice|vegetables|beans|side)\b/.test(t)) return "Side";
  return "Entrée";
}

/** Sort pasted recipe text into a draft card. Throws if nothing usable was found. */
/**
 * Join lines a photo (or a narrow column) broke in two. Steps: a line that starts in
 * lowercase continues the previous one. Ingredients are stricter (a lowercase line can be
 * its own ingredient, "salt and pepper"): when the line before ends in a comma, hyphen,
 * "and" / "or" or an open bracket, or the line is just a word or two ("sausage").
 */
export function joinWrapped(lines: string[], ingredients: boolean): string[] {
  const out: string[] = [];
  for (const l of lines) {
    const prev = out[out.length - 1];
    const startsLower = /^[a-z(]/.test(l) && !STEP_NUM.test(l);
    const prevOpen = prev != null && (/[,(-]$|\b(and|or|of|with|to|the|a)$/i.test(prev) || (prev.split("(").length > prev.split(")").length));
    // a stray word or two in lowercase ("sausage", "sauce") finishes the ingredient above it
    const tail = /^[a-z]/.test(l) && l.split(" ").length <= 2 && !SEASONING.test(l) && !UNMEASURED.test(l);
    const join = prev != null && !/:$/.test(prev) && (ingredients ? (prevOpen || tail) && !QTY_RE.test(l) : startsLower || /-$/.test(prev));
    if (join) out[out.length - 1] = /-$/.test(prev!) && /^[a-z]/.test(l) ? prev!.slice(0, -1) + l : `${prev} ${l}`;
    else out.push(l);
  }
  return out;
}

export function parseRecipeText(
  raw: string,
  sourceUrl = "",
  titleHint = "",
): ParsedRecipe {
  let text = raw.replace(/\r/g, "");
  text = text.replace(/\u2044/g, "/"); // "1⁄2" (fraction slash, common in photo text) → "1/2"
  for (const [f, r] of Object.entries(FRACTIONS)) text = text.split(f).join(r);
  text = text.replace(/(\d)\s+(\d\/\d)/g, "$1 $2").replace(/ /g, " ");
  const lines = text
    .split("\n")
    .map((l) =>
      l
        .replace(/^[\s•·*▢□☐◻▪●○✓✔-]+/, "")
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter((l) => l && !JUNK.test(l));
  if (lines.length < 2)
    throw new Error("Paste the whole recipe — the ingredients and the steps.");

  const warnings: string[] = [];
  const ingStart = lines.findIndex((l) => ING_HEAD.test(l));
  const stepStart = lines.findIndex((l) => STEP_HEAD.test(l));

  let ingLines: string[] = [];
  let stepLines: string[] = [];
  let before: string[] = [];
  if (ingStart >= 0 && stepStart > ingStart) {
    before = lines.slice(0, ingStart);
    ingLines = lines.slice(ingStart + 1, stepStart);
    stepLines = lines.slice(stepStart + 1);
  } else if (ingStart >= 0) {
    before = lines.slice(0, ingStart);
    // no steps heading: ingredients run while lines look like ingredients
    const after = lines.slice(ingStart + 1);
    const cut = after.findIndex(
      (l) => !QTY_RE.test(l) && l.split(" ").length > 8,
    );
    ingLines = cut < 0 ? after : after.slice(0, cut);
    stepLines = cut < 0 ? [] : after.slice(cut);
  } else {
    // no headings at all: lines starting with an amount are ingredients, longer sentences are steps
    warnings.push(
      "No “Ingredients” heading was found, so the ingredients were guessed.",
    );
    let started = false;
    for (const l of lines) {
      if (QTY_RE.test(l) && l.split(" ").length <= 14) {
        ingLines.push(l);
        started = true;
      } else if (!started) before.push(l);
      else stepLines.push(l);
    }
  }
  // Text read from a photo breaks lines at the edge of the card: a line starting in
  // lowercase (or after a hyphen) continues the line before it.
  stepLines = joinWrapped(stepLines, false);
  ingLines = joinWrapped(ingLines, true);
  // stop at Notes / Nutrition
  const endAt = stepLines.findIndex((l) => END_HEAD.test(l));
  const extra = endAt >= 0 ? stepLines.slice(endAt + 1) : [];
  if (endAt >= 0) stepLines = stepLines.slice(0, endAt);

  // section sub-headings inside ingredients ("For the sauce:") become notes on the following lines
  const ingredients: [number, string, string, string?][] = [];
  const unread: string[] = [];
  let section = "";
  for (const l of ingLines) {
    if (/:$/.test(l) && !QTY_RE.test(l)) {
      section = l
        .replace(/:$/, "")
        .replace(/^for\s+(the\s+)?/i, "")
        .trim();
      continue;
    }
    const p = parseIngredient(l);
    if (!p) {
      unread.push(l);
      continue;
    }
    const note = [p.note, section && `for the ${section.toLowerCase()}`]
      .filter(Boolean)
      .join("; ");
    ingredients.push(
      note ? [p.qty, p.unit, p.name, note] : [p.qty, p.unit, p.name],
    );
  }
  if (!ingredients.length)
    throw new Error(
      "Couldn't find any ingredients. Make sure the copied text includes the ingredient list.",
    );
  if (unread.length)
    warnings.push(
      `${unread.length} ingredient line(s) couldn't be read: ${unread.slice(0, 3).join("; ")}`,
    );

  const steps = stepLines
    .filter((l) => !/:$/.test(l) || l.split(" ").length > 6)
    .map((l) => l.replace(STEP_NUM, "").trim())
    .filter((l) => l.length > 2);
  if (!steps.length)
    warnings.push("No steps were found — add them in the editor.");

  const title =
    titleHint ||
    (before.find(
      (l) =>
        l.split(" ").length <= 12 &&
        !TITLE_JUNK.test(l) &&
        !/^(prep|cook|total|serves|servings|yield|makes|by )\b/i.test(l) &&
        !/\d+\s*(min|hr|hour)/i.test(l),
    ) ??
      "Pasted recipe");
  const servings = Number(
    text.match(
      /(serves|servings|yield|yields|makes)\s*:?\s*(about\s*)?(\d+)/i,
    )?.[3] ?? 0,
  );
  if (!servings)
    warnings.push("Servings weren't found — set the yield so scaling works.");
  const prep = minutesFrom(text, "prep");
  const cook = minutesFrom(text, "cook");
  const total = minutesFrom(text, "total") || prep + cook;

  const aheadNotes = extra
    .filter((l) =>
      /\b(ahead|make-ahead|store|refrigerat|freez|reheat)\b/i.test(l),
    )
    .join(" ");
  const recipe = buildCard({
    title,
    servings,
    prep,
    total,
    ingredients,
    steps,
    aheadNotes,
    url: sourceUrl,
    by: "paste",
  });
  return { recipe, warnings };
}

/**
 * House style for steps: one or two short actions per step, like the app's own recipes.
 * Paragraphs are split at sentence ends (one action per step); tiny bits like "Drain." stay
 * with the step before.
 * (The wording isn't changed.)
 */
export function houseStyleSteps(steps: string[]): string[] {
  const out: string[] = [];
  for (const raw of steps) {
    const step = raw.replace(/\s+/g, " ").replace(STEP_NUM, "").trim();
    if (!step) continue;
    const sentences = step.split(/(?<=[.!?])\s+(?=[A-Z0-9])/);
    let cur = "";
    for (const sentence of sentences) {
      if (!cur) cur = sentence;
      else if (sentence.length < 20)
        cur = `${cur} ${sentence}`; // "Drain." stays with its step
      else {
        out.push(cur);
        cur = sentence;
      }
    }
    if (cur) out.push(cur);
  }
  return out.map((s) => {
    const t = s.charAt(0).toUpperCase() + s.slice(1);
    return /[.!?)]$/.test(t) ? t : `${t}.`;
  });
}

/** Shared by the paste reader and the shared-page reader: fills in category, equipment, allergens, checks. */
export function buildCard(input: {
  title: string;
  servings: number;
  prep: number;
  total: number;
  ingredients: [number, string, string, string?][];
  steps: string[];
  aheadNotes: string;
  url: string;
  by: "paste" | "share" | "photo";
}): Recipe {
  const { title, servings, prep, total, ingredients, aheadNotes } = input;
  const steps = houseStyleSteps(input.steps);
  const all = `${ingredients.map((i) => i[2]).join(" ")} `;
  const allergens = ALLERGENS.filter(([, re]) => re.test(all)).map(([n]) => n);
  const equipment = EQUIPMENT.filter(([, re]) => re.test(steps.join(" "))).map(
    ([n]) => n,
  );
  const hasProtein =
    /\b(chicken|turkey|beef|pork|ham|sausage|bacon|fish|salmon|shrimp|eggs?|meat|lamb)\b/i.test(
      all,
    );
  const safetyCheckpoints = hasProtein
    ? [
        "Check the internal temperature against your facility's standard and log it.",
      ]
    : [];
  const name = title.replace(/\s*recipe$/i, "").trim() || "Pasted recipe";
  const recipe = makeRecipe({
    name,
    category: guessCategory(name, all),
    yieldPortions: servings > 0 ? servings : 4,
    portionSize: "1 serving",
    ingredients,
    steps,
    equipment,
    activeMinutes: prep,
    totalMinutes: total,
    aheadNotes,
    safetyCheckpoints,
    allergens,
    source: "user",
  });
  return {
    ...recipe,
    importedFrom: {
      url: input.url.trim(),
      at: new Date().toISOString(),
      by: input.by,
    },
  };
}
