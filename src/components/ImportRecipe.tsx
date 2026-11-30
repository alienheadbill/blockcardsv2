"use client";
import { useEffect, useRef, useState } from "react";
import { clearApiKey, getApiKey, setApiKey } from "@/lib/ai/key";
import { importRecipeFromUrl } from "@/lib/ai/recipeImport";
import type { Recipe } from "@/lib/recipes/recipes";
import { Banner, Button, Field, inputCls, Sheet } from "./ui";

/** Paste a link → AI reads the recipe and rewrites it as a card → the cook checks it in the editor. */
export function ImportSheet({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: (draft: Recipe) => void }) {
  const [url, setUrl] = useState("");
  const [hasKey, setHasKey] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [editingKey, setEditingKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open) {
      setHasKey(!!getApiKey());
      setError(null);
    }
  }, [open]);

  const close = () => {
    abort.current?.abort();
    setBusy(false);
    onClose();
  };

  const run = async () => {
    setError(null);
    setBusy(true);
    abort.current = new AbortController();
    try {
      const { recipe } = await importRecipeFromUrl(url, getApiKey(), abort.current.signal);
      setUrl("");
      onImported(recipe);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const showKeyForm = !hasKey || editingKey;

  return (
    <Sheet open={open} onClose={close} title="Import a recipe from a link">
      <div className="space-y-3">
        <p className="text-sm text-muted">
          Paste a link to a recipe. AI reads the page and rewrites the recipe as a card in the app&apos;s style — same ingredients and amounts, clear steps, prep-ahead notes and allergens. You check it before saving.
        </p>

        {showKeyForm ? (
          <form
            className="space-y-2 rounded-xl border-2 border-line p-3"
            onSubmit={(e) => {
              e.preventDefault();
              try {
                setApiKey(keyInput);
                setKeyInput("");
                setHasKey(true);
                setEditingKey(false);
                setError(null);
              } catch (err) {
                setError(err instanceof Error ? err.message : "Couldn't save the key.");
              }
            }}
          >
            <p className="text-sm font-bold">One-time setup: your Anthropic API key</p>
            <p className="text-xs text-muted">
              The AI (Claude) is paid per use by your own Anthropic account — a recipe import usually costs a few cents. Get a key at{" "}
              <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
                console.anthropic.com
              </a>{" "}
              and set a monthly spend limit there. The key stays on this phone only — it&apos;s never in backups or “Copy my data”.
            </p>
            <Field label="API key">
              <input
                className={inputCls}
                type="password"
                autoComplete="off"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="sk-ant-…"
                aria-label="Anthropic API key"
              />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" disabled={!keyInput.trim()}>
                Save key
              </Button>
              {hasKey && (
                <Button variant="ghost" onClick={() => setEditingKey(false)}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        ) : (
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-ok">✓ API key saved on this phone</span>
            <button type="button" className="text-muted underline" onClick={() => setEditingKey(true)}>
              Change
            </button>
            <button
              type="button"
              className="text-danger underline"
              onClick={() => {
                if (window.confirm("Remove the API key from this phone?")) {
                  clearApiKey();
                  setHasKey(false);
                }
              }}
            >
              Remove
            </button>
          </p>
        )}

        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void run();
          }}
        >
          <Field label="Recipe link">
            <input
              className={inputCls}
              type="url"
              inputMode="url"
              autoComplete="off"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://…"
              aria-label="Recipe link"
              disabled={busy}
            />
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={!url.trim() || !hasKey || busy}>
            {busy ? "Reading the recipe… (about 30 seconds)" : "Import recipe"}
          </Button>
          {busy && (
            <Button variant="ghost" className="w-full" onClick={() => abort.current?.abort()}>
              Cancel
            </Button>
          )}
        </form>

        {error && <Banner tone="danger">{error}</Banner>}
        <p className="text-xs text-muted">Needs internet. Don&apos;t paste anything with resident information — the link is sent to Anthropic to read the page.</p>
      </div>
    </Sheet>
  );
}
