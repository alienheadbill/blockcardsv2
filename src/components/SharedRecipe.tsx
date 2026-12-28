"use client";
import { useState } from "react";
import { readShared } from "@/lib/recipes/fromPage";
import { SHORTCUT_SCRIPT } from "@/lib/recipes/shortcutScript";
import type { Recipe } from "@/lib/recipes/recipes";
import { Banner, Button, Sheet, toast } from "./ui";

/** Read the clipboard's HTML and plain-text versions (whatever is there). */
async function readClipboard(): Promise<{ html: string; text: string }> {
  let html = "";
  let text = "";
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      if (!html && item.types.includes("text/html"))
        html = await (await item.getType("text/html")).text();
      if (!text && item.types.includes("text/plain"))
        text = await (await item.getType("text/plain")).text();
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
export function SharedRecipeButton({
  onAdded,
}: {
  onAdded: (recipe: Recipe) => boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState<null | "setup" | "link-only" | "nothing">(
    null,
  );

  const add = async () => {
    setBusy(true);
    try {
      const { html, text } = await readClipboard();
      const res = readShared(html, text);
      if (res.kind === "recipe") {
        if (onAdded(res.recipe))
          toast(
            res.warnings[0] ??
              `Added “${res.recipe.name}” — give it a quick look`,
          );
      } else setHelp(res.kind);
    } catch {
      toast(
        "Couldn't read what you shared. Tap Allow/Paste if your phone asks.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button
        size="lg"
        className="w-full"
        disabled={busy}
        onClick={() => void add()}
      >
        {busy ? "Reading…" : "📥 Add the shared recipe"}
      </Button>
      <button
        type="button"
        className="text-sm font-semibold text-primary underline"
        onClick={() => setHelp("setup")}
      >
        How to share a recipe from Safari (one-time setup)
      </button>
      <Sheet
        open={help !== null}
        onClose={() => setHelp(null)}
        title="Share recipes from Safari"
      >
        {help === "link-only" && (
          <div className="mb-3">
            <Banner>
              Only the link was copied. The “Add to Blockcards” shortcut copies
              the whole recipe page — set it up below (once), then share again.
            </Banner>
          </div>
        )}
        {help === "nothing" && (
          <div className="mb-3">
            <Banner>
              Nothing recipe-like was copied. On the recipe page, tap Share →
              Add to Blockcards, then come back and tap “Add the shared recipe”.
            </Banner>
          </div>
        )}
        <div className="space-y-4 text-base">
          <div>
            <h3 className="font-extrabold">Every time (3 taps)</h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>
                On the recipe in Safari, tap <strong>Share</strong> →{" "}
                <strong>Add to Blockcards</strong>.
              </li>
              <li>Open Blockcards → Recipes.</li>
              <li>
                Tap <strong>📥 Add the shared recipe</strong> (tap{" "}
                <strong>Paste</strong>/<strong>Allow</strong> if asked). Done —
                it&apos;s saved.
              </li>
            </ol>
          </div>
          <div>
            <h3 className="font-extrabold">
              One-time setup (a few minutes, free)
            </h3>
            <ol className="mt-1 list-decimal space-y-2 pl-5">
              <li>
                iPhone <strong>Settings</strong> → <strong>Apps</strong> →{" "}
                <strong>Shortcuts</strong> → <strong>Advanced</strong> → turn on{" "}
                <strong>Allow Running Scripts</strong>.
              </li>
              <li>
                Tap this button: <CopyScriptButton />
              </li>
              <li>
                Open the <strong>Shortcuts</strong> app. Open your{" "}
                <strong>Add to Blockcards</strong> shortcut (or tap{" "}
                <strong>+</strong> and name a new one{" "}
                <strong>Add to Blockcards</strong>).
              </li>
              <li>
                If it has <strong>Get Contents of URL</strong>, remove it (tap
                its ⓧ).
              </li>
              <li>
                Tap the search bar at the bottom, search{" "}
                <strong>Run JavaScript on Web Page</strong> and tap it.
              </li>
              <li>
                Tap inside the code in that action, select all of it, delete it,
                and <strong>Paste</strong> (you copied the script in step 2).
              </li>
              <li>
                Make sure <strong>Copy to Clipboard</strong> is below it and
                says <strong>Copy JavaScript Result</strong> (if not, tap the
                blue word and pick <strong>JavaScript Result</strong>).
              </li>
              <li>
                At the top it should say “Receive … from{" "}
                <strong>Share Sheet</strong>” (if it says Nowhere, tap it and
                pick Share Sheet). Tap <strong>Done</strong>.
              </li>
            </ol>
            <p className="mt-2 text-sm text-muted">
              The first time you share from a website, your iPhone asks if the
              shortcut can use that site — tap <strong>Allow</strong> (or Always
              Allow).
            </p>
          </div>
          <p className="text-sm text-muted">
            No accounts, no money, nothing installed — the Shortcut reads the
            recipe from the page you&apos;re looking at and the app sorts it on
            your phone. If something comes out wrong, tap Edit on the recipe, or
            use <strong>📋 Paste a recipe</strong>. Android: use Paste a recipe.
          </p>
        </div>
      </Sheet>
    </>
  );
}

function CopyScriptButton() {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      className="mt-1"
      onClick={() => {
        void navigator.clipboard.writeText(SHORTCUT_SCRIPT).then(
          () => {
            setCopied(true);
            toast("Script copied — now paste it in the Shortcuts app");
          },
          () => toast("Couldn't copy. Try again.", "error"),
        );
      }}
    >
      {copied ? "✓ Script copied" : "📋 Copy the script"}
    </Button>
  );
}

/**
 * "📷 Add a recipe from a photo": the iPhone reads the text in the photo (Live Text, built in,
 * free, on the phone) and copies it; one tap here sorts it into a card and saves it.
 */
export function PhotoRecipeButton({
  onAdded,
}: {
  onAdded: (recipe: Recipe) => boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState<null | "setup" | "nothing">(null);
  const add = async () => {
    setBusy(true);
    try {
      const { text } = await readClipboard();
      const res =
        text.trim() && !/^https?:\/\/\S+$/i.test(text.trim())
          ? readShared("", text)
          : ({ kind: "nothing" } as const);
      if (res.kind === "recipe") {
        const recipe = {
          ...res.recipe,
          importedFrom: { ...res.recipe.importedFrom!, by: "photo" as const },
        };
        if (onAdded(recipe))
          toast(
            res.warnings[0] ??
              `Added “${recipe.name}” — check it against the photo`,
          );
      } else setHelp("nothing");
    } catch {
      toast(
        "Couldn't read what you copied. Tap Allow/Paste if your phone asks.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Button
        size="lg"
        variant="outline"
        className="w-full"
        disabled={busy}
        onClick={() => void add()}
      >
        {busy ? "Reading…" : "📷 Add a recipe from a photo"}
      </Button>
      <button
        type="button"
        className="text-sm font-semibold text-primary underline"
        onClick={() => setHelp("setup")}
      >
        How to copy a recipe from a photo
      </button>
      <Sheet
        open={help !== null}
        onClose={() => setHelp(null)}
        title="Recipes from a photo"
      >
        {help === "nothing" && (
          <div className="mb-3">
            <Banner>
              No recipe was copied yet. Copy the text from the photo first
              (below), then tap “Add a recipe from a photo” again.
            </Banner>
          </div>
        )}
        <div className="space-y-4 text-base">
          <div className="rounded-xl border-2 border-accent bg-accent-soft/50 p-3">
            <h3 className="font-extrabold">
              Easiest: your Recipe scanner (uses your Claude plan)
            </h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>
                Open your <strong>Recipe scanner</strong> in the Claude app (or
                claude.ai) and tap <strong>📷 Take a picture</strong>.
              </li>
              <li>
                Claude reads it into a card (steps rewritten one action each).
                Tap <strong>📋 Copy for Blockcards</strong>.
              </li>
              <li>
                Come back here → <strong>📷 Add a recipe from a photo</strong>.
                Done.
              </li>
            </ol>
          </div>
          <p>
            No Claude? Your iPhone can read the words in a photo by itself —
            free, nothing to install. Copy them, then one tap here saves the
            recipe.
          </p>
          <div>
            <h3 className="font-extrabold">Take a new picture</h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>
                Open the <strong>Camera</strong> and point it at the recipe (fit
                the whole thing in, flat and well lit).
              </li>
              <li>
                Tap the <strong>Live Text</strong> button that appears in the
                corner (a square with lines in it).
              </li>
              <li>
                Tap <strong>Copy All</strong>.
              </li>
              <li>
                Come back here → <strong>📷 Add a recipe from a photo</strong>{" "}
                (tap <strong>Allow Paste</strong> if asked).
              </li>
            </ol>
          </div>
          <div>
            <h3 className="font-extrabold">A photo you already took</h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>
                Open it in <strong>Photos</strong> and tap the{" "}
                <strong>Live Text</strong> button (or press and hold on the
                words).
              </li>
              <li>
                Tap <strong>Select All</strong> → <strong>Copy</strong>, then
                come back and tap <strong>📷 Add a recipe from a photo</strong>.
              </li>
            </ol>
          </div>
          <div>
            <h3 className="font-extrabold">
              Faster: a one-tap Shortcut (optional)
            </h3>
            <ol className="mt-1 list-decimal space-y-1 pl-5">
              <li>
                In <strong>Shortcuts</strong> tap <strong>+</strong>, name it{" "}
                <strong>Scan to Blockcards</strong>.
              </li>
              <li>
                Add <strong>Take Photo</strong>, then{" "}
                <strong>Extract Text from Image</strong>, then{" "}
                <strong>Copy to Clipboard</strong>. Tap <strong>Done</strong>.
              </li>
              <li>
                Put it on your Home Screen (tap ⌄ by its name →{" "}
                <strong>Add to Home Screen</strong>). Tap it, snap the recipe,
                open Blockcards → <strong>📷 Add a recipe from a photo</strong>.
              </li>
            </ol>
          </div>
          <p className="text-sm text-muted">
            Works best with printed recipes and cards; neat handwriting usually
            works, messy handwriting may not. The app opens the saved recipe so
            you can check it. Android: use <strong>Google Lens</strong> → Copy
            text.
          </p>
        </div>
      </Sheet>
    </>
  );
}
