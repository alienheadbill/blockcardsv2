"use client";
import { useEffect, useState } from "react";
import { exportFull, restore } from "@/lib/state/backup";
import { getState, replaceState } from "@/lib/state/store";
import { Banner, Button, Sheet, toast } from "./ui";

/**
 * Moving data between Safari and the Home Screen app.
 *
 * On iPhone, a web app added to the Home Screen keeps its OWN storage, separate from
 * Safari's copy of the same site — so prep items made in Safari don't appear in the
 * Home Screen app. Copy here, paste there. (Safari can also clear a site's data after
 * 7 days without a visit; Home Screen apps are exempt.)
 */

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function isIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

export async function copyAllData(): Promise<boolean> {
  const text = JSON.stringify(exportFull(getState()));
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied — now open the Home Screen app → Reports → Paste my data");
    return true;
  } catch {
    toast("Couldn't copy. Use “Download all workspaces” instead.", "error");
    return false;
  }
}

/** Replace everything with pasted data (validated; the previous data can be put back with Undo restore). */
export function PasteDataSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const apply = (raw: string) => {
    setError(null);
    const res = restore(getState(), raw.trim());
    if (!res.ok) return setError(res.error);
    if (!window.confirm("Replace the data in this app with the pasted copy? (You can undo this under Backup & restore.)")) return;
    replaceState(res.state, "paste");
    toast("Data moved in ✓");
    setText("");
    onClose();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Paste my data">
      <div className="space-y-3">
        <p className="text-sm text-muted">In the other copy of the app (e.g. Safari) tap “Copy my data”, then come back here.</p>
        <Button
          className="w-full"
          onClick={async () => {
            try {
              const t = await navigator.clipboard.readText();
              if (!t) return setError("The clipboard is empty — copy your data first.");
              apply(t);
            } catch {
              setError("Couldn't read the clipboard. Long-press the box below and choose Paste.");
            }
          }}
        >
          Paste from clipboard
        </Button>
        <textarea
          className="min-h-28 w-full rounded-xl border-2 border-line bg-surface p-2 font-mono text-xs"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="…or long-press here and Paste"
          aria-label="Pasted data"
        />
        <Button variant="outline" className="w-full" disabled={!text.trim()} onClick={() => apply(text)}>
          Use pasted text
        </Button>
        {error && <Banner tone="danger">{error}</Banner>}
      </div>
    </Sheet>
  );
}

const DISMISS_KEY = "kitchen-blockcards:safari-note-dismissed";

/** Shown only in Safari (not the Home Screen app) on iPhone/iPad. */
export function SafariNote() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = window.localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      /* storage blocked */
    }
    setShow(isIOS() && !isStandalone() && !dismissed);
  }, []);
  if (!show) return null;
  return (
    <div className="mb-3 rounded-xl border-2 border-accent bg-accent-soft/60 p-3 text-sm" role="note">
      <p className="font-bold">Use the Home Screen app to keep your prep list</p>
      <p className="mt-1">
        You&apos;re in Safari. On iPhone, the Home Screen app keeps its <strong>own separate copy</strong> of your data, and Safari can clear
        this copy if the site isn&apos;t opened for 7 days. Tap Share → <strong>Add to Home Screen</strong>, then move your data over:
        tap <strong>Copy my data</strong> here, open the Home Screen app → Reports → <strong>Paste my data</strong>.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <a href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/install/`} className="inline-flex min-h-10 items-center rounded-xl border-2 border-line bg-surface px-3 text-sm font-semibold">
          How to add it
        </a>
        <Button size="sm" onClick={() => void copyAllData()}>
          Copy my data
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            try {
              window.localStorage.setItem(DISMISS_KEY, "1");
            } catch {
              /* fine */
            }
            setShow(false);
          }}
        >
          Got it
        </Button>
      </div>
    </div>
  );
}
