export const pad2 = (value) => String(value).padStart(2, "0");

export function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[character]));
}

export function icon(name, extraClass = "") {
  return `<svg class="icon ${extraClass}" aria-hidden="true"><use href="/icons.svg#icon-${name}"></use></svg>`;
}

export function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function isMobile(mobileQuery) {
  return window.matchMedia(mobileQuery).matches;
}

export function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function toISO(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseISO(iso) {
  const [year, month, day] = String(iso).split("-").map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0); // noon avoids DST edge cases
}

export function todayISO() {
  return toISO(new Date());
}

export function addDaysISO(iso, days) {
  const date = parseISO(iso);
  date.setDate(date.getDate() + days);
  return toISO(date);
}

export function isValidISODate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toISO(parseISO(value)) === value;
}

export function formatNumber(value, locale, maximumFractionDigits = 0) {
  const number = Number(value);
  if (!Number.isFinite(number)) return formatNumber(0, locale, maximumFractionDigits);
  return number.toLocaleString(locale, { maximumFractionDigits });
}

export function formatWeight(value, locale) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return "";
  return number.toLocaleString(locale, { style: "unit", unit: "kilogram", maximumFractionDigits: 2 });
}

export function plainWeight(value) {
  return value === null || value === undefined ? "" : String(value);
}

export function normalizeWeight(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

export function formatSignedPercent(value, locale, isRTL) {
  const rounded = Math.round(Math.abs(value));
  const sign = value < 0 ? "−" : "+";
  return `${sign}${formatNumber(rounded, locale)}${isRTL ? "٪" : "%"}`;
}
