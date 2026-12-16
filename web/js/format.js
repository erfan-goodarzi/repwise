import { isRTL, locale, t } from "./i18n.js";
import { addDaysISO, formatNumber, formatWeight, parseISO, todayISO } from "./utils.js";

export function dateText(date, options = { dateStyle: "long" }) {
  return parseISO(date).toLocaleDateString(locale(), options);
}

export function dayTitle(date) {
  if (date === todayISO()) return t("date.today");
  if (date === addDaysISO(todayISO(), -1)) return t("date.yesterday");
  if (isRTL()) {
    return t("date.withWeekday", { weekday: dateText(date, { weekday: "long" }), date: dateText(date) });
  }
  return dateText(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

export function number(value, digits = 0) {
  return formatNumber(value, locale(), digits);
}

export function count(value, unit) {
  const name = t(`unit.${unit}`);
  return `${number(value)} ${isRTL() || value === 1 ? name : name + "s"}`;
}

export function setText(set) {
  return t(set.weight === null ? "set.body" : "set.weighted", {
    reps: number(set.reps), weight: formatWeight(set.weight, locale()),
  });
}

export function exerciseSpec(exercise) {
  return t(exercise.defaultWeight === null ? "spec.body" : "spec.weight", {
    sets: number(exercise.defaultSets), reps: number(exercise.defaultReps),
    weight: formatWeight(exercise.defaultWeight, locale()),
  });
}
