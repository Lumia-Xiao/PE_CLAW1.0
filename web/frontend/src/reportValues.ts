import type { Json } from "./api";
import { t as tr } from "./i18n";

export type Fields = Record<string, Json>;
export const object = (v: Json | undefined): v is Fields =>
  !!v && typeof v === "object" && !Array.isArray(v);
export const fields = (v: Json | undefined): Fields => object(v) ? v : {};
export const records = (v: Json | undefined): Fields[] => Array.isArray(v) ? v.filter(object) : [];
export const available = (v: Json | undefined): v is Fields =>
  object(v) && Object.keys(v).length > 0 && v.available !== false &&
  !["blocked", "unavailable", "not_available", "not_evaluated", "failed", "not_applicable"].includes(String(v.status));

export const scalar = (v: Json | undefined) => object(v) ? v.value : v;
export function number(v: Json | undefined) {
  const value = scalar(v);
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}
export function format(v: Json | undefined): string {
  if (v == null) return tr("未提供");
  return typeof v === "number" ? Number(v.toPrecision(6)).toString() : String(v);
}
export function reading(v: Json | undefined): string {
  const value = scalar(v);
  if (value == null || typeof value === "object" || value === "") return "—";
  return [format(value), fields(v).unit].filter(Boolean).join(" ");
}
