"use client";
import { useState } from "react";
import { parseRecipeText } from "@/lib/recipes/parseText";
import type { Recipe } from "@/lib/recipes/recipes";
import { Banner, Button, Field, inputCls, Sheet, toast } from "./ui";

/** Paste a recipe copied from a website → the app sorts it into a card → the cook checks it. Free, on the phone. */
export function PasteRecipeSheet({ open, onClose, onParsed }: { open: boolean; onClose: () => void; onParsed: (draft: Recipe) => void }) {
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState<string | null>(null);

  const sort = () => {
    setError(null);
    try {
      const url = link.trim() && /^https?:\/\//i.test(link.trim()) ? link.trim() : "";
      const { recipe, warnings } = parseRecipeText(text, url);
      if (warnings.length) toast(warnings[0]!);
      setText("");
      setLink("");
      onParsed(recipe);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't read that recipe.");
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Paste a recipe">
      <div className="space-y-3">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
          <li>
            On the recipe website, tap <strong>Print</strong> or <strong>Jump to recipe</strong> if there is one (less clutter).
          </li>
          <li>Press and hold on the recipe title, drag to the last step, and tap <strong>Copy</strong>.</li>
          <li>Paste it below and tap <strong>Sort it into a card</strong>. You&apos;ll check it before it&apos;s saved.</li>
        </ol>
        <textarea
          className="min-h-56 w-full rounded-xl border-2 border-line bg-surface p-3 text-sm"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"Chicken Pot Pie\nServes 6\n\nIngredients\n2 cups cooked chicken, diced\n…\n\nInstructions\n1. Preheat the oven to 400°F.\n…"}
          aria-label="Pasted recipe"
        />
        <Field label="Where it's from (optional)">
          <input className={inputCls} type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…" aria-label="Recipe link" />
        </Field>
        <Button size="lg" className="w-full" disabled={!text.trim()} onClick={sort}>
          Sort it into a card
        </Button>
        {error && <Banner tone="danger">{error}</Banner>}
        <p className="text-xs text-muted">Works on your phone — free, no internet needed, nothing is sent anywhere.</p>
      </div>
    </Sheet>
  );
}
