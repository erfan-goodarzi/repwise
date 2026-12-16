import { count, dateText, number, setText } from "../format.js";
import { t } from "../i18n.js";
import { getExercise, setsForExercise, sortedSessions, statsFromSets } from "../store.js";
import { emptyState } from "../ui.js";
import { escapeHTML as esc, icon } from "../utils.js";
import { filterBar, sessionsInRange } from "./progress-filter.js";

function deleteButton(session) {
  return `<button class="history-delete" type="button" data-action="delete-day" data-date="${esc(session.date)}"
    aria-label="${esc(t("history.deleteAria", { date: dateText(session.date) }))}">${icon("trash")}</button>`;
}

function historyCard(state, session) {
  const logged = session.loggedExercises;
  const { totalSets, totalReps } = statsFromSets(setsForExercise(session, "all"));
  const names = logged.map((item) => getExercise(state, item.exerciseId)?.name ?? item.exerciseId);
  return `<article class="history-card">
    <button class="history-open" type="button" data-action="edit-day" data-date="${esc(session.date)}"
      aria-label="${esc(t("history.editAria", { date: dateText(session.date) }))}">
      <span class="date-badge"><span class="date-badge-month">${esc(dateText(session.date, { month: "short" }))}</span>
        <span class="date-badge-day">${esc(dateText(session.date, { day: "numeric" }))}</span></span>
      <span class="history-info"><strong class="history-title">${esc(dateText(session.date))}</strong>
        <span class="history-meta">${esc([count(logged.length, "exercise"), count(totalSets, "set"), count(totalReps, "rep")].join(" · "))}</span>
        <span class="history-exercises">${esc(names.join(" · "))}</span></span>
      <span class="history-chevron">${icon("chevron-right")}</span>
    </button>${deleteButton(session)}</article>`;
}

function exerciseEntry(session, sets) {
  return `<article class="history-entry">
    <h3 class="history-entry-date">${esc(dateText(session.date))}</h3>
    <footer class="history-entry-footer">
      <div class="set-chip-list">${sets.map((set, index) => `<span class="set-chip">
        <span class="set-chip-index">${number(index + 1)}</span><strong>${esc(setText(set))}</strong></span>`).join("")}</div>
      <div class="history-entry-actions">
        <button class="edit-day-button" type="button" data-action="edit-day" data-date="${esc(session.date)}">
          ${icon("edit")}${esc(t("history.editInLog"))}</button>${deleteButton(session)}
      </div>
    </footer>
  </article>`;
}

export function renderHistory(panel, state, selected, range) {
  const sessions = range === "all" ? sortedSessions(state, true) : sessionsInRange(state, range, true);
  const exercise = getExercise(state, selected);
  const filter = filterBar(state, "history", selected, range, t(exercise ? "history.exerciseNote" : "history.allNote"));
  if (!sessions.length && range !== "all") {
    panel.innerHTML = filter + emptyState("calendar", t("filter.emptyTitle"), t("filter.emptyText"));
    return;
  }
  if (!exercise) {
    panel.innerHTML = filter + (sessions.length
      ? `<div class="history-list">${sessions.map((session) => historyCard(state, session)).join("")}</div>`
      : emptyState("calendar", t("history.emptyTitle"), t("history.emptyText")));
    return;
  }
  const matches = sessions.map((session) => [session, setsForExercise(session, selected)]).filter(([, sets]) => sets.length);
  const { best } = statsFromSets(matches.flatMap(([, sets]) => sets));
  panel.innerHTML = filter + (best ? `<div class="history-exercise-head"><h2>${esc(exercise.name)}</h2>
    <p class="history-exercise-stats">${esc(t(range === "all" ? "history.allTimeBest" : "history.rangeBest", {
      sessions: count(matches.length, "session"), best: setText(best),
    }))}</p></div><div class="history-list">${matches.map(([session, sets]) => exerciseEntry(session, sets)).join("")}</div>`
    : emptyState("calendar", t("history.noExerciseTitle"), t("history.noExerciseText", { name: exercise.name })));
}
