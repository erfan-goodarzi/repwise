import { t } from "../i18n.js";
import { escapeHTML as esc, icon } from "../utils.js";

export function filterBar(state, id, selected, note) {
  const options = state.data.exercises.map((exercise) => `<option value="${esc(exercise.id)}"
    ${exercise.id === selected ? "selected" : ""}>${esc(exercise.name + (exercise.archived ? t("charts.removedSuffix") : ""))}</option>`);
  return `<div class="filter-bar">
    <p class="filter-note">${esc(note)}</p>
    <label class="filter-field" for="${id}">${esc(t("filter.exercise"))}
      <span class="select-wrap"><select class="select-input" id="${id}">
        <option value="all">${esc(t("charts.allExercises"))}</option>${options.join("")}</select>${icon("chevron-down")}
      </span>
    </label>
  </div>`;
}
