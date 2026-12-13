"use client";
import { useEffect, useState } from "react";

export type WakeState = "on" | "unsupported" | "off";

/**
 * Keep the screen on while `active` (Screen Wake Lock API: iPhone Safari 16.4+, Home Screen
 * apps on iOS 18.4+, Android Chrome). The phone drops the lock when the app is hidden,
 * so it's asked for again whenever the app comes back.
 */
export function useWakeLock(active: boolean): WakeState {
  const [state, setState] = useState<WakeState>("off");
  useEffect(() => {
    if (!active) return;
    const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLockSentinel> } }).wakeLock;
    if (!wl) {
      setState("unsupported");
      return;
    }
    let sentinel: WakeLockSentinel | null = null;
    let stopped = false;
    const ask = async () => {
      if (stopped || document.visibilityState !== "visible") return;
      try {
        sentinel = await wl.request("screen");
        if (stopped) {
          void sentinel.release();
          return;
        }
        setState("on");
        sentinel.addEventListener("release", () => {
          if (!stopped) setState("off");
        });
      } catch {
        setState("off");
      }
    };
    void ask();
    const onVis = () => {
      if (document.visibilityState === "visible") void ask();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVis);
      void sentinel?.release().catch(() => {});
    };
  }, [active]);
  return state;
}
