"use client";
import { useMemo, useState } from "react";
import { shortEntreeName } from "@/lib/counting";
import { addDays, formatShort, localToday, type ISODate } from "@/lib/dates";
import { MEAL_LABELS } from "@/lib/menu/types";
import { PIZZA_IDEAS, PIZZA_TAGS, pizzaToRecipe, searchLinks, type PizzaIdea, type PizzaTag } from "@/lib/recipes/pizzaIdeas";
import { normDish as norm, recipeFor } from "@/lib/recipes/find";
import * as ops from "@/lib/state/ops";
import { useAppState } from "@/lib/state/store";
import type { WorkspaceId } from "@/lib/workspaces";
import { useProfile } from "./useProfile";
import { act, Badge, Button, Sheet } from "./ui";

/** Links that open the phone's browser to search for a dish. */
export function SearchButtons({ dish, compact = false }: { dish: string; compact?: boolean }) {
  const l = searchLinks(dish);
  const cls = `inline-flex min-h-11 items-center justify-center rounded-xl border-2 px-3 text-sm font-bold ${compact ? "" : "flex-1"}`;
  return (
    <span className="flex flex-wrap gap-2">
      <a href={l.web} target="_blank" rel="noopener noreferrer" className={`${cls} border-primary text-primary`} aria-label={`Search the web for ${dish} recipes`}>
        🔍 Recipes
      </a>
      <a href={l.big} target="_blank" rel="noopener noreferrer" className={`${cls} border-line`} aria-label={`Search the web for large-batch ${dish} recipes`}>
        🔍 For 50
      </a>
    </span>
  );
}

const BackTip = () => (
  <p className="rounded-lg bg-surface-2 p-2 text-sm">
    Found one you like? On the recipe page tap <strong>Share → Add to Blockcards</strong>, come back here and tap <strong>📥 Add the shared recipe</strong>. If
    the page opened inside the app instead of Safari, tap the <strong>compass</strong> (Open in Safari) first.
  </p>
);

/** St. Ann's: every dish on the menu for the next week, with your recipe or a search for one. */
export function MenuRecipeFinder({ open, onClose, onOpenRecipe }: { open: boolean; onClose: () => void; onOpenRecipe: (id: string) => void }) {
  const state = useAppState((s) => s);
  const profile = useProfile("stann");
  const recipes = state.workspaces.stann.recipes;
  const [days, setDays] = useState(7);
  const dishes = useMemo(() => {
    if (!open) return [];
    const today = localToday();
    const out = new Map<string, { dish: string; when: string[] }>();
    for (let i = 0; i < days; i++) {
      const date: ISODate = addDays(today, i);
      for (const m of profile.meals) {
        for (const item of ops.mealFor(state, date, m).items) {
          if (/danish|doughnut|yogurt|^milk|coffee|juice/i.test(item.text)) continue;
          const dish = shortEntreeName(item.text);
          const key = norm(dish);
          if (!key) continue;
          const when = `${i === 0 ? "Today" : formatShort(date).split(",")[0]}${profile.meals.length > 1 ? ` ${MEAL_LABELS[m].toLowerCase()}` : ""}`;
          const cur = out.get(key);
          if (cur) {
            if (!cur.when.includes(when)) cur.when.push(when);
          } else out.set(key, { dish, when: [when] });
        }
      }
    }
    return [...out.values()];
  }, [open, state, profile.meals, days]);
  const missing = dishes.filter((d) => !recipeFor(recipes, d.dish));
  const have = dishes.filter((d) => recipeFor(recipes, d.dish));

  return (
    <Sheet open={open} onClose={onClose} title="Recipes for the menu">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted">
            The next {days} days · {missing.length} without a recipe
          </p>
          <Button size="sm" variant="outline" onClick={() => setDays((d) => (d === 7 ? 28 : 7))}>
            {days === 7 ? "Show 4 weeks" : "Show 1 week"}
          </Button>
        </div>
        <BackTip />
        <ul className="space-y-2" aria-label="Menu dishes without a recipe">
          {missing.map((d) => (
            <li key={d.dish} className="rounded-xl border border-line p-3">
              <p className="font-bold">{d.dish}</p>
              <p className="mb-2 text-xs text-muted">{d.when.slice(0, 4).join(" · ")}</p>
              <SearchButtons dish={d.dish} />
            </li>
          ))}
        </ul>
        {have.length > 0 && (
          <div>
            <h3 className="mb-1 font-extrabold">Already in your recipes</h3>
            <ul className="space-y-1">
              {have.map((d) => {
                const r = recipeFor(recipes, d.dish)!;
                return (
                  <li key={d.dish}>
                    <button type="button" className="flex min-h-11 w-full items-center justify-between rounded-xl border border-ok/40 bg-ok-soft px-3 text-left font-semibold" onClick={() => onOpenRecipe(r.id)}>
                      <span>{d.dish}</span>
                      <span className="text-sm text-ok">📖 {r.name}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </Sheet>
  );
}

/** Built-in pizza ideas: browse, "Surprise me", save one as a recipe card. */
export function PizzaIdeas({ ws, open, onClose, onOpenRecipe }: { ws: WorkspaceId; open: boolean; onClose: () => void; onOpenRecipe: (id: string) => void }) {
  const recipes = useAppState((s) => s.workspaces[ws].recipes);
  const [tag, setTag] = useState<PizzaTag | "All">("All");
  const [pick, setPick] = useState<string | null>(null);
  const list = PIZZA_IDEAS.filter((p) => tag === "All" || p.tag === tag);
  const surprise = () => {
    const pool = PIZZA_IDEAS.filter((p) => p.id !== pick);
    const p = pool[Math.floor(Math.random() * pool.length)]!;
    setTag("All");
    setPick(p.id);
    requestAnimationFrame(() => document.getElementById(`pizza-${p.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };
  const save = (idea: PizzaIdea) => {
    const r = pizzaToRecipe(idea);
    if (act((s) => ops.saveRecipe(s, ws, r, "Saved from pizza ideas"), `Saved “${r.name}” to your recipes`)) onOpenRecipe(r.id);
  };

  return (
    <Sheet open={open} onClose={onClose} title="Pizza ideas">
      <div className="space-y-3">
        <Button className="w-full" onClick={surprise}>
          🎲 Surprise me
        </Button>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Kind of pizza">
          {(["All", ...PIZZA_TAGS] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tag === t}
              onClick={() => setTag(t)}
              className={`min-h-10 rounded-full border-2 px-3 text-sm font-bold ${tag === t ? "border-primary bg-primary text-primary-ink" : "border-line"}`}
            >
              {t}
            </button>
          ))}
        </div>
        <ul className="space-y-2">
          {list.map((p) => {
            const saved = recipes.find((r) => norm(r.name) === norm(pizzaToRecipeName(p)));
            return (
              <li key={p.id} id={`pizza-${p.id}`} className={`rounded-xl border-2 p-3 ${pick === p.id ? "border-accent bg-accent-soft/40" : "border-line"}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-lg font-extrabold">{p.name}</p>
                  <Badge>{p.tag}</Badge>
                </div>
                <p className="text-sm">{p.pitch}</p>
                <p className="mt-1 text-sm text-muted">
                  <strong>Base:</strong> {p.sauce[2]}
                  {p.cheese.length > 0 && (
                    <>
                      {" "}
                      · <strong>Cheese:</strong> {p.cheese.map((c) => c[2].replace(/^shredded |^grated /, "").replace(/,.*$/, "")).join(", ")}
                    </>
                  )}
                  {p.toppings.length > 0 && (
                    <>
                      {" "}
                      · <strong>On top:</strong> {p.toppings.map((c) => c[2].replace(/,.*$/, "")).join(", ")}
                    </>
                  )}
                  {p.finish?.length ? (
                    <>
                      {" "}
                      · <strong>After baking:</strong> {p.finish.map((c) => c[2].replace(/,.*$/, "")).join(", ")}
                    </>
                  ) : null}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {saved ? (
                    <Button size="sm" variant="outline" onClick={() => onOpenRecipe(saved.id)} aria-label={`Open ${saved.name}`}>
                      📖 In your recipes
                    </Button>
                  ) : (
                    <Button size="sm" onClick={() => save(p)} aria-label={`Save ${p.name} to my recipes`}>
                      + Save to my recipes
                    </Button>
                  )}
                  <a href={searchLinks(`${p.name} pizza`).web} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center rounded-xl border-2 border-line px-3 text-sm font-bold">
                    🔍 More like this
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted">
          Ideas written for Blockcards — amounts are for one 16-inch pizza (8 slices) and scale like any recipe. Check allergens against your product labels.
        </p>
      </div>
    </Sheet>
  );
}

const pizzaToRecipeName = (p: PizzaIdea) => `${p.name} Pizza`.replace(/Pizza Pizza$/, "Pizza");
