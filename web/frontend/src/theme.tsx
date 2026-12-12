import { useSyncExternalStore } from "react";
import { t as tr, useLanguage } from "./i18n";

export type Theme = "light" | "dark";

const storageKey = "pe-claw-theme-v1";
const listeners = new Set<() => void>();
const valid = (value: unknown): value is Theme => value === "light" || value === "dark";

function readTheme(): Theme {
  try {
    const value = localStorage.getItem(storageKey);
    if (valid(value)) return value;
  } catch {
    /* Theme switching still works when browser storage is unavailable. */
  }
  return "light";
}

let theme = readTheme();

function applyTheme(): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

applyTheme();

export function setTheme(next: Theme): void {
  if (next === theme) return;
  theme = next;
  try { localStorage.setItem(storageKey, next); } catch { /* Keep the in-memory preference. */ }
  applyTheme();
  listeners.forEach((listener) => listener());
}

window.addEventListener("storage", (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  const next = readTheme();
  if (next !== theme) {
    theme = next;
    applyTheme();
    listeners.forEach((listener) => listener());
  }
});

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () => theme);
}

export function ThemeSwitcher() {
  useLanguage();
  const selected = useTheme();
  const dark = selected === "dark";
  const label = dark ? tr("切换到白天模式") : tr("切换到夜间模式");
  return <button
    type="button"
    className="theme-switcher"
    aria-label={label}
    title={label}
    aria-pressed={dark}
    onClick={() => setTheme(dark ? "light" : "dark")}
  >
    <span className="theme-icon" aria-hidden="true">{dark ? "☾" : "☀"}</span>
    <span>{dark ? tr("夜间") : tr("白天")}</span>
  </button>;
}
