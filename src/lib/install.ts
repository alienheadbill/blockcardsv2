"use client";
/**
 * Android/Chrome "Install app" support. Chrome fires `beforeinstallprompt` when the
 * app can be installed; we keep the event so an "Install" button can show the prompt.
 * (iPhone has no such event — installing there is Share → Add to Home Screen.)
 */
type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let deferred: PromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function listenForInstall() {
  if (typeof window === "undefined") return;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as PromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    emit();
  });
}

export const canPromptInstall = () => !!deferred;
export const justInstalled = () => installed;

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const e = deferred;
  deferred = null;
  emit();
  await e.prompt();
  const choice = await e.userChoice;
  return choice.outcome === "accepted";
}

export function onInstallChange(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}
