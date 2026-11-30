/**
 * The cook's own Anthropic API key for AI features. Kept in this browser only,
 * under its own storage key — never in the app state, so it is never included
 * in backups, "Copy my data", or anything that leaves the phone except the call
 * to Anthropic itself.
 */
const KEY = "kitchen-blockcards:anthropic-api-key";

export function getApiKey(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function setApiKey(value: string): void {
  const v = value.trim();
  if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(v)) throw new Error("That doesn't look like an Anthropic API key (it starts with sk-ant-).");
  window.localStorage.setItem(KEY, v);
}

export function clearApiKey(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}
