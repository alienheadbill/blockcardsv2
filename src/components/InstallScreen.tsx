"use client";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { canPromptInstall, onInstallChange, promptInstall } from "@/lib/install";
import { isIOS, isStandalone } from "./DataTransfer";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

function ShareIcon() {
  // the iPhone Share icon: a box with an arrow pointing up
  return (
    <svg viewBox="0 0 24 24" className="inline h-5 w-5 align-text-bottom" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-label="Share icon" role="img">
      <path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" />
    </svg>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1b2a4a] font-bold text-white" aria-hidden>
        {n}
      </span>
      <span className="pt-1 text-base">{children}</span>
    </li>
  );
}

/** "Get the app" — how to put Kitchen Blockcards on an iPhone or Android, and how to share it. */
export function InstallScreen() {
  const [platform, setPlatform] = useState<"iphone" | "android">("iphone");
  const [standalone, setStandalone] = useState(false);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const canInstall = useSyncExternalStore(onInstallChange, canPromptInstall, () => false);

  useEffect(() => {
    setPlatform(isIOS() ? "iphone" : /Android/i.test(navigator.userAgent) ? "android" : "iphone");
    setStandalone(isStandalone());
    setLink(`${window.location.origin}${base}/install/`);
    setCanShare(typeof navigator.share === "function");
  }, []);

  return (
    <main className="mx-auto max-w-xl px-4 py-6 text-[#0d1626]" style={{ paddingTop: "max(1.5rem, env(safe-area-inset-top))" }}>
      <Link href="/" className="text-sm font-semibold text-[#1b2a4a] underline">
        ← Kitchen Blockcards
      </Link>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#1b2a4a]">Get the app on your phone</h1>
      <p className="mt-1 text-[#4a5568]">Free, no App Store, works on iPhone and Android, and updates itself.</p>

      {standalone && (
        <p className="mt-4 rounded-xl bg-[#dff3e6] px-3 py-2 font-semibold text-[#17703a]" role="status">
          ✓ You&apos;re already using the installed app.
        </p>
      )}

      <div role="tablist" aria-label="Phone" className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-[#eef1f6] p-1">
        {(
          [
            ["iphone", "iPhone"],
            ["android", "Android"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={platform === k}
            onClick={() => setPlatform(k)}
            className={`min-h-12 rounded-lg text-base font-bold ${platform === k ? "bg-[#1b2a4a] text-white" : "text-[#4a5568]"}`}
          >
            {l}
          </button>
        ))}
      </div>

      <section className="mt-4 rounded-2xl border border-[#cfd6e3] bg-white p-4" aria-label={platform === "iphone" ? "iPhone steps" : "Android steps"}>
        {platform === "iphone" ? (
          <ol className="space-y-3">
            <Step n={1}>
              Open this page in <strong>Safari</strong>.
            </Step>
            <Step n={2}>
              Tap the <strong>Share</strong> button <ShareIcon /> at the bottom of the screen.
            </Step>
            <Step n={3}>
              Scroll down and tap <strong>Add to Home Screen</strong>, then <strong>Add</strong>.
            </Step>
            <Step n={4}>
              Open <strong>Blockcards</strong> from your Home Screen — always use the icon, not Safari.
            </Step>
          </ol>
        ) : (
          <div className="space-y-3">
            {canInstall && (
              <button
                type="button"
                onClick={() => void promptInstall()}
                className="min-h-14 w-full rounded-xl bg-[#1b2a4a] text-lg font-bold text-white"
              >
                Install Kitchen Blockcards
              </button>
            )}
            <ol className="space-y-3">
              {canInstall ? (
                <Step n={1}>
                  Tap <strong>Install</strong> above, then <strong>Install</strong> again.
                </Step>
              ) : (
                <>
                  <Step n={1}>
                    Open this page in <strong>Chrome</strong>.
                  </Step>
                  <Step n={2}>
                    Tap the <strong>⋮</strong> menu (top right), then <strong>Install app</strong> (or <strong>Add to Home screen</strong>).
                  </Step>
                </>
              )}
              <Step n={canInstall ? 2 : 3}>
                Open <strong>Blockcards</strong> from your Home screen or app drawer.
              </Step>
            </ol>
          </div>
        )}
      </section>

      <section className="mt-4 rounded-2xl border border-[#cfd6e3] bg-white p-4 text-center" aria-label="Share with coworkers">
        <h2 className="text-lg font-bold">Share it with coworkers</h2>
        <p className="text-sm text-[#4a5568]">Have them scan this with their phone camera, or send them the link.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${base}/app-qr.svg`} alt="QR code that opens this page" width={220} height={220} className="mx-auto my-3 h-56 w-56" />
        <div className="flex flex-wrap justify-center gap-2">
          {canShare && (
            <button
              type="button"
              className="min-h-12 rounded-xl bg-[#1b2a4a] px-4 font-bold text-white"
              onClick={() => navigator.share({ title: "Kitchen Blockcards", text: "Our kitchen app — open this to put it on your phone:", url: link }).catch(() => {})}
            >
              Share link
            </button>
          )}
          <button
            type="button"
            className="min-h-12 rounded-xl border-2 border-[#cfd6e3] px-4 font-bold"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? "✓ Link copied" : "Copy link"}
          </button>
        </div>
        <p className="mt-2 break-all text-xs text-[#4a5568]">{link}</p>
      </section>

      <section className="mt-4 space-y-2 rounded-2xl bg-[#fff1cf] p-4 text-sm text-[#5c3d00]" aria-label="Good to know">
        <p>
          <strong>Each phone keeps its own data.</strong> Counts and prep lists aren&apos;t shared between phones — everyone has their own notebook.
          To move your data to a new phone, use Reports → Backup &amp; restore.
        </p>
        <p>
          <strong>Demo only:</strong> use made-up room numbers (like “Demo 104”), never real resident names or health information.
        </p>
      </section>

      <Link href="/" className="mt-6 block min-h-12 rounded-xl bg-[#b8901f] py-3 text-center text-lg font-bold text-[#1b2a4a]">
        Open the app →
      </Link>
    </main>
  );
}
