"use client";
import { useEffect } from "react";
import { listenForInstall } from "@/lib/install";

export function ServiceWorker() {
  useEffect(() => {
    // Ask the phone not to clear this app's data when space is low (best effort; Safari 17+, Chrome).
    navigator.storage?.persist?.().catch(() => {});
    listenForInstall();
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
      navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` }).catch(() => {
        /* the app still works without offline shell caching */
      });
    }
  }, []);
  return null;
}
