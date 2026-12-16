import { t } from "../i18n.js";
import { sortedSessions } from "../store.js";
import { addDaysISO, escapeHTML as esc, icon, todayISO } from "../utils.js";

const rangeDays = { week: 7, month: 30 };

export function sessionsInRange(state, range, descending = false) {
  const today = todayISO();
  const days = rangeDays[range];
  const start = days ? addDaysISO(today, 1 - days) : "";
  return sortedSessions(state, descending).filter(({ date }) => date >= start && date <= today);
}

function selectField(id, label, options) {
  return `<label class="filter-field" for="${id}">${esc(label)}
    <span class="select-wrap"><select class="select-input" id="${id}">${options}</select>${icon("chevron-down")}</span>
  </label>`;
}

export function filterBar(state, view, selected, range, note) {
  const exercises = [`<option value="all">${esc(t("charts.allExercises"))}</option>`,
    ...state.data.exercises.map((exercise) => `<option value="${esc(exercise.id)}"
      ${exercise.id === selected ? "selected" : ""}>${esc(exercise.name + (exercise.archived ? t("charts.removedSuffix") : ""))}</option>`)];
  const dates = ["all", "week", "month"].map((key) =>
    `<option value="${key}" ${key === range ? "selected" : ""}>${esc(t(`filter.range.${key}`))}</option>`);
  return `<div class="filter-bar">
    <p class="filter-note">${esc(note)}</p>
    <div class="filter-fields">
      ${selectField(`${view}-exercise`, t("filter.exercise"), exercises.join(""))}
      ${selectField(`${view}-range`, t("filter.date"), dates.join(""))}
    </div>
  </div>`;
}
