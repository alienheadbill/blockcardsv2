/**
 * Read a recipe from a whole web page (what the "Add to Blockcards" iPhone Shortcut
 * copies). Most recipe sites include a tidy copy of the recipe for search engines
 * (schema.org "Recipe" JSON-LD) — we read that. If a page doesn't have it, the page's
 * text goes through the paste reader instead. Runs on the phone; free; no AI.
 */
import type { Recipe } from "./recipes";
import { buildCard, parseIngredient, parseRecipeText } from "./parseText";

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  frac12: "½",
  frac14: "¼",
  frac34: "¾",
  frac13: "⅓",
  frac23: "⅔",
  frac18: "⅛",
  deg: "°",
  ndash: "–",
  mdash: "—",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  hellip: "…",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code =
        e[1] === "x" || e[1] === "X"
          ? parseInt(e.slice(2), 16)
          : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

const clean = (s: unknown) =>
  decodeEntities(String(s ?? "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();

/** "PT1H15M" → 75 */
export function isoMinutes(v: unknown): number {
  const m = String(v ?? "").match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!m) return 0;
  return Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
}

/** "8", "6 servings", ["4", "4 servings"], "2 potpies (8 servings each)" → servings */
export function servingsFrom(v: unknown): number {
  const vals = (Array.isArray(v) ? v : [v]).map((x) => clean(x));
  for (const s of vals) {
    const each = s.match(/^(\d+)\D+\((\d+)\s*servings?\s*each\)/i);
    if (each) return Number(each[1]) * Number(each[2]);
    const serv = s.match(/(\d+)\s*(servings?|portions?|people)/i);
    if (serv) return Number(serv[1]);
  }
  for (const s of vals) {
    const n = s.match(/\d+/);
    if (n) return Number(n[0]);
  }
  return 0;
}

type Json = Record<string, unknown>;

function* walk(x: unknown): Generator<Json> {
  if (Array.isArray(x)) for (const y of x) yield* walk(y);
  else if (x && typeof x === "object") {
    yield x as Json;
    const g = (x as Json)["@graph"];
    if (g) yield* walk(g);
  }
}

const isRecipe = (o: Json) => {
  const t = o["@type"];
  return t === "Recipe" || (Array.isArray(t) && t.includes("Recipe"));
};

/** Steps from string | string[] | HowToStep[] | HowToSection[] */
function stepsFrom(v: unknown, section = ""): string[] {
  if (typeof v === "string") {
    return clean(v.replace(/<\/(p|li|br)>|<br\s*\/?>/gi, "\n"))
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (!Array.isArray(v))
    return v && typeof v === "object" ? stepsFrom([v], section) : [];
  const out: string[] = [];
  for (const item of v) {
    if (typeof item === "string") out.push(...stepsFrom(item));
    else if (item && typeof item === "object") {
      const o = item as Json;
      const t = String(o["@type"] ?? "");
      if (t === "HowToSection" || o.itemListElement) {
        const name = clean(o.name);
        out.push(
          ...stepsFrom(o.itemListElement, name).map((s, i) =>
            i === 0 && name ? `${name}: ${s}` : s,
          ),
        );
      } else {
        const text = clean(o.text ?? o.name);
        if (text) out.push(text);
      }
    }
  }
  return out;
}

export function recipeFromJsonLd(html: string, url = ""): Recipe | null {
  const blocks = [
    ...html.matchAll(
      /<script[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi,
    ),
  ];
  for (const b of blocks) {
    let data: unknown;
    try {
      data = JSON.parse(b[1]!.trim());
    } catch {
      continue; // a broken block on the page — try the next one
    }
    for (const o of walk(data)) {
      if (!isRecipe(o)) continue;
      const ingredients: [number, string, string, string?][] = [];
      let section = "";
      for (const line of Array.isArray(o.recipeIngredient)
        ? o.recipeIngredient
        : Array.isArray(o.ingredients)
          ? o.ingredients
          : []) {
        const text = clean(line);
        // "For the sauce:" is a heading for the lines under it, not an ingredient
        if (/:$/.test(text) && !/^\d/.test(text)) {
          section = text
            .replace(/:$/, "")
            .replace(/^for\s+(the\s+)?/i, "")
            .trim();
          continue;
        }
        const p = parseIngredient(text);
        if (!p) continue;
        const note = [p.note, section && `for the ${section.toLowerCase()}`]
          .filter(Boolean)
          .join("; ");
        ingredients.push(
          note ? [p.qty, p.unit, p.name, note] : [p.qty, p.unit, p.name],
        );
      }
      if (!ingredients.length) continue;
      const prep = isoMinutes(o.prepTime);
      const total = isoMinutes(o.totalTime) || prep + isoMinutes(o.cookTime);
      const pageUrl =
        url ||
        (typeof o.url === "string" ? o.url : "") ||
        (typeof o["@id"] === "string" && /^https?:/.test(o["@id"] as string)
          ? (o["@id"] as string).split("#")[0]!
          : "");
      return buildCard({
        title: clean(o.name) || "Shared recipe",
        servings: servingsFrom(o.recipeYield),
        prep,
        total,
        ingredients,
        steps: stepsFrom(o.recipeInstructions),
        aheadNotes: "",
        url: /^https?:\/\//i.test(pageUrl) ? pageUrl : "",
        by: "share",
      });
    }
  }
  return null;
}

/** Visible text of a page, roughly as a person would copy it. */
export function pageText(html: string): string {
  return decodeEntities(
    html
      .replace(
        /<(script|style|noscript|svg|nav|header|footer|form)[\s\S]*?<\/\1>/gi,
        " ",
      )
      .replace(/<\/(p|div|li|h[1-6]|tr|section|article)>|<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

function pageUrl(html: string): string {
  const m =
    html.match(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i) ??
    html.match(
      /<meta[^>]+property=["']og:url["'][^>]*content=["']([^"']+)["']/i,
    );
  return m && /^https?:\/\//i.test(m[1]!) ? decodeEntities(m[1]!) : "";
}

/** The recipe's name from the page's markup: the recipe card's name, then og:title, the first <h1>, <title>. */
export function pageTitle(html: string): string {
  const pick = [
    html.match(
      /<[^>]+class=["'][^"']*recipe-(?:name|title)[^"']*["'][^>]*>([\s\S]*?)<\/(?:h\d|div|span|p)>/i,
    )?.[1],
    html.match(
      /<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)["']/i,
    )?.[1],
    html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1],
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.split(/\s[|–—-]\s/)[0],
  ];
  for (const p of pick) {
    const t = clean(p)
      .replace(/\s*recipe$/i, "")
      .trim();
    if (t && t.split(" ").length <= 12) return t;
  }
  return "";
}

export type SharedResult =
  | { kind: "recipe"; recipe: Recipe; warnings: string[] }
  | { kind: "link-only"; url: string }
  | { kind: "nothing" };

/**
 * Whatever is on the clipboard: a whole page (HTML), the page's text, or just a link.
 * `html` and `text` are the clipboard's HTML and plain-text versions (either may be empty).
 */
export function readShared(html: string, text: string): SharedResult {
  const h = html.trim();
  const t = text.trim();
  // a whole web page as text (the Shortcut may hand over the page source as plain text)
  const source = /<html|<script|<body/i.test(h)
    ? h
    : /<html|<script|<body/i.test(t)
      ? t
      : h;
  if (source) {
    const url = pageUrl(source);
    const fromLd = recipeFromJsonLd(source, url);
    if (fromLd) return { kind: "recipe", recipe: fromLd, warnings: [] };
    const body = pageText(source);
    try {
      const { recipe, warnings } = parseRecipeText(
        body,
        url,
        pageTitle(source),
      );
      return {
        kind: "recipe",
        recipe: {
          ...recipe,
          importedFrom: { ...recipe.importedFrom!, by: "share" },
        },
        warnings,
      };
    } catch {
      /* fall through to the text version */
    }
  }
  if (/^https?:\/\/\S+$/i.test(t)) return { kind: "link-only", url: t };
  if (t) {
    try {
      const { recipe, warnings } = parseRecipeText(t);
      return {
        kind: "recipe",
        recipe: {
          ...recipe,
          importedFrom: { ...recipe.importedFrom!, by: "share" },
        },
        warnings,
      };
    } catch {
      return { kind: "nothing" };
    }
  }
  return { kind: "nothing" };
}
