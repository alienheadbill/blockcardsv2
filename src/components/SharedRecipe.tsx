"use client";
import { useState } from "react";
import { readShared } from "@/lib/recipes/fromPage";
import type { Recipe } from "@/lib/recipes/recipes";
import { Banner, Button, Sheet, toast } from "./ui";

/** Read the clipboard's HTML and plain-text versions (whatever is there). */
async function readClipboard(): Promise<{ html: string; text: string }> {
  let html = "";
  let text = "";
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      if (!html && item.types.includes("text/html")) html = await (await item.getType("text/html")).text();
      if (!text && item.types.includes("text/plain")) text = await (await item.getType("text/plain")).text();
    }
  } catch {
    /* older browsers: plain text only */
  }
  if (!html && !text) text = await navigator.clipboard.readText();
  return { html, text };
}

/**
 * "📥 Add the shared recipe": after Safari → Share → "Add to Blockcards" (an iPhone
 * Shortcut that copies the page), one tap here reads it and saves the recipe.
 * Free — the Shortcut and the app do everything on the phone.
 */
export function SharedRecipeButton({ onAdded }: { onAdded: (recipe: Recipe) => boolean }) {
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState<null | "setup" | "link-only" | "nothing">(null);

  const add = async () => {
    setBusy(true);
    try {
      const { html, text } = await readClipboard();
      const res = readShared(html, text);
      if (res.kind === "recipe") {
        if (onAdded(res.recipe)) toast(res.warnings[0] ?? `Added “${res.recipe.name}” — give it a quick look`);
      } else setHelp(res.kind);
    } catch {
      toast("Couldn't read what you shared. Tap Allow/Paste if your phone asks.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button size="lg" className="w-full" disabled={busy} onClick={() => void add()}>
        {busy ? "Reading…" : "📥 Add the shared recipe"}
      </Button>
      <button type="button" className="text-sm font-semibold text-primary underline" onClick={() => setHelp("setup")}>
        How to share a recipe from Safari (one-time setup)
      </button>
      <Sheet open={help !== null} onClose={() => setHelp(null)} title="Share recipes from Safari">
        {help === "link-only" && (
          <div className="mb-3">
            <Banner>Only the link was copied. The “Add to Blockcards” shortcut copies the whole recipe page — set it up below (once), then share again.</Banner>
          </div>
        )}
        {help === "nothing" && (
          <div className="mb-3">
            <Banner>Nothing recipe-like was copied. On the recipe page, tap Share → Add to Blockcards, then come back and tap “Add the shared recipe”.</Banner>
          </div>
        )}
        <div className="space-y-4 text-base">
          <div>
            <h3 className="font-extrabold">Every time (3 taps)</h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>
                On the recipe in Safari, tap <strong>Share</strong> → <strong>Add to Blockcards</strong>.
              </li>
              <li>Open Blockcards → Recipes.</li>
              <li>
                Tap <strong>📥 Add the shared recipe</strong> (tap <strong>Paste</strong>/<strong>Allow</strong> if asked). Done — it&apos;s saved.
              </li>
            </ol>
          </div>
          <div>
            <h3 className="font-extrabold">One-time setup (about a minute, free)</h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>
                Open the <strong>Shortcuts</strong> app (it comes with the iPhone) and tap <strong>+</strong>.
              </li>
              <li>
                Name it <strong>Add to Blockcards</strong>.
              </li>
              <li>
                Tap <strong>Add Action</strong>, search <strong>Get Contents of URL</strong> and tap it. In it, tap the blue <strong>URL</strong> and choose{" "}
                <strong>Shortcut Input</strong>.
              </li>
              <li>
                At the top it now says “Receive <em>Any</em> input from <em>Nowhere</em>” — tap <strong>Nowhere</strong> and choose{" "}
                <strong>Share Sheet</strong>.
              </li>
              <li>
                Add the action <strong>Copy to Clipboard</strong> under it. Tap <strong>Done</strong>.
              </li>
            </ol>
          </div>
          <p className="text-sm text-muted">
            No accounts, no money, nothing installed — the Shortcut just copies the page and the app reads the recipe on your phone. A few sites block this;
            for those, use <strong>📋 Paste a recipe</strong>. Android: use Paste a recipe.
          </p>
        </div>
      </Sheet>
    </>
  );
}
