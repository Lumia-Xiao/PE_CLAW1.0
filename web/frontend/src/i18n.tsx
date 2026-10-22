import { useSyncExternalStore } from "react";
import { messages } from "./messages";
import { catalogMessages } from "./catalogMessages";

export type Language = "zh-CN" | "en";
const storageKey = "pe-claw-language-v1";
const listeners = new Set<() => void>();
const valid = (value: unknown): value is Language => value === "zh-CN" || value === "en";
function readLanguage(): Language {
  try {
    const value = localStorage.getItem(storageKey);
    if (valid(value)) return value;
  } catch { /* Language switching also works when storage is disabled. */ }
  return "zh-CN";
}
let language = readLanguage();
const translations = new Map<string, readonly [string, string]>();
for (const pair of [...messages, ...catalogMessages]) {
  for (const source of pair) if (!translations.has(source)) translations.set(source, pair);
}

/** Translate display strings without modifying identifiers, units or engineering data. */
export function t(source: string | null | undefined, ...values: (string | number)[]): string {
  if (!source) return source ?? "";
  const pair = translations.get(source);
  const text = pair ? pair[language === "en" ? 1 : 0] : source;
  return text.replace(/\{(\d+)\}/g, (placeholder, index: string) =>
    values[Number(index)] === undefined ? placeholder : String(values[Number(index)]));
}

// Errors remain in their original language in state so a language switch also
// updates an already-visible validation error, without making another request.
export function messageText(source: string): string {
  const voltage = /^运行点输入电压必须位于设计范围 (.+)–(.+) V。$/.exec(source);
  if (voltage) return t("运行点输入电压必须位于设计范围 {0}–{1} V。", voltage[1], voltage[2]);
  const request = /^请求失败（(\d+)）$/.exec(source);
  if (request) return t("请求失败（{0}）", request[1]);
  const stageFailure = /^Design failed at ([a-z_]+); completed stages were saved$/.exec(source);
  if (stageFailure) return t("设计在{0}阶段失败；已保留完成阶段。", stageText(stageFailure[1]));
  return t(source);
}

const stageNames: Record<string, string> = {
  queued: "排队中", queue: "排队中", validate: "校验", topology: "拓扑",
  devices: "半导体", capacitor: "电容", magnetic: "磁性器件", magnetics: "磁性器件",
  operating_point: "运行点", waveform: "波形", waveforms: "波形", loss: "损耗",
  thermal: "热分析", geometry: "几何", efficiency: "效率", efficiency_sweep: "效率",
  report: "报告", finalize: "完成处理", cancelled: "已取消", expired: "结果已过期",
};
export const stageText = (source: string) => t(stageNames[source] || source);

function applyLanguage(): void {
  document.documentElement.lang = language;
  document.title = language === "en" ? "PE-Claw · Converter Design" : "PE-Claw · 转换器设计";
}
applyLanguage();
export function setLanguage(next: Language): void {
  if (next === language) return;
  language = next;
  try { localStorage.setItem(storageKey, next); } catch { /* Keep the in-memory preference. */ }
  applyLanguage();
  listeners.forEach((listener) => listener());
}
window.addEventListener("storage", (event) => {
  if (event.key !== storageKey && event.key !== null) return;
  const next = readLanguage();
  if (next !== language) {
    language = next;
    applyLanguage();
    listeners.forEach((listener) => listener());
  }
});
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, () => language);
}
export function LanguageSwitcher() {
  const selected = useLanguage();
  return <label className="language-switcher">
    <span>{selected === "en" ? "Language" : "语言"}</span>
    <select aria-label="语言 / Language" value={selected}
      onChange={(event) => { if (valid(event.target.value)) setLanguage(event.target.value); }}>
      <option value="zh-CN">中文</option>
      <option value="en">English</option>
    </select>
  </label>;
}
