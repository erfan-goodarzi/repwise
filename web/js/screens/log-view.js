import { t } from "../i18n.js";
import { count, dateText, dayTitle, exerciseSpec, number } from "../format.js";
import { activeExercises, activeGroupExercises, findLoggedExercise, getExercise, getSession, latestSessionBefore } from "../store.js";
import { emptyState } from "../ui.js";
import { escapeHTML as esc, icon, isMobile, plainWeight, todayISO } from "../utils.js";
import { MAX_REPS, MAX_WEIGHT, MOBILE_QUERY } from "../config.js";

export function renderLog(els, state, pickerOpen, pickerQuery) {
  const date = state.logDate;
  const isToday = date === todayISO();
  const day = dateText(date, { month: "short", day: "numeric" });
  els.logTitle.textContent = dayTitle(date);
  els.logEyebrow.textContent = t(isToday ? "log.eyebrowToday" : "log.eyebrow");
  els.datePillLabel.textContent = isToday ? t("date.todayPill", { date: day }) : day;
  els.nextDayButton.disabled = date >= todayISO();
  els.todayButton.disabled = isToday;

  const session = getSession(state, date);
  const logged = session?.loggedExercises ?? [];
  const library = activeExercises(state);
  els.sessionSummary.textContent = [
    count(logged.length, "exercise"),
    count(logged.reduce((total, exercise) => total + exercise.sets.length, 0), "set"),
  ].join(" · ");
  els.sessionExercises.innerHTML = logged.length
    ? logged.map((exercise) => cardHTML(state, date, exercise)).join("")
    : emptyState("log", t(library.length ? "log.emptyNothingTitle" : "log.emptyLibraryTitle"),
      t(library.length
        ? (isMobile(MOBILE_QUERY) ? "log.emptyNothingTextMobile" : "log.emptyNothingText")
        : "log.emptyLibraryText"),
      library.length ? "" : `<a class="inline-link" href="#exercises">${esc(t("log.emptyLibraryLink"))}</a>`);
  els.sessionFooter.innerHTML = logged.length
    ? `<button class="quiet-danger" type="button" data-action="delete-workout">${icon("trash")}${esc(t("log.deleteWorkout"))}</button>`
    : "";
  els.pickerCard.classList.toggle("is-open", pickerOpen);
  els.pickerToggle.setAttribute("aria-expanded", String(pickerOpen));
  els.pickerBody.hidden = !pickerOpen;
  els.pickerBody.innerHTML = library.length
    ? `<label class="picker-search">${icon("search")}<input type="search" class="picker-query"
        aria-label="${esc(t("picker.search"))}" placeholder="${esc(t("picker.search"))}" value="${esc(pickerQuery)}"></label>
       <div class="picker-list"></div>`
    : `<p class="picker-empty">${esc(t("picker.empty"))}</p>`;
  renderPickerResults(els, state, session, pickerQuery);
}

export function renderPickerResults(els, state, session, query) {
  const list = els.pickerBody.querySelector(".picker-list");
  if (!list) return;
  const term = query.trim().toLocaleLowerCase();
  const matches = ({ name }) => name.toLocaleLowerCase().includes(term);
  const groups = state.data.groups.filter(matches).map((group) => {
    const members = activeGroupExercises(group, state.data.exercises);
    if (!members.length) return "";
    const added = members.every(({ id }) => findLoggedExercise(session, id));
    const detail = t("groups.pickerCount", { count: count(members.length, "exercise") });
    return `<button type="button" class="picker-item${added ? " is-added" : ""}" data-action="pick-group"
      data-id="${esc(group.id)}" aria-label="${esc(t(added ? "picker.alreadyAria" : "groups.addAria", { name: group.name }))}">
      <span class="picker-copy"><strong>${esc(group.name)}</strong><small>${esc(detail)}</small></span>
      <span class="picker-add">${icon(added ? "check" : "plus")}</span>
    </button>`;
  }).join("");
  const exercises = activeExercises(state).filter(matches).map((exercise) => {
    const added = Boolean(findLoggedExercise(session, exercise.id));
    return `<button type="button" class="picker-item${added ? " is-added" : ""}" data-action="pick"
      data-id="${esc(exercise.id)}" aria-label="${esc(t(added ? "picker.alreadyAria" : "picker.addAria", { name: exercise.name }))}">
      <span class="picker-copy"><strong>${esc(exercise.name)}</strong><small>${esc(exerciseSpec(exercise))}</small></span>
      <span class="picker-add">${icon(added ? "check" : "plus")}</span>
    </button>`;
  }).join("");
  list.innerHTML = groups + exercises || `<p class="picker-empty">${esc(t("picker.noResults"))}</p>`;
}

function cardHTML(state, date, logged) {
  const name = getExercise(state, logged.exerciseId)?.name ?? logged.exerciseId;
  const last = latestSessionBefore(state, logged.exerciseId, date);
  const subtitle = last ? t("log.lastDone", { date: dateText(last) }) : t("log.firstTime");
  return `<article class="log-card" data-exercise="${esc(logged.exerciseId)}">
    <header class="log-card-head">
      <div><h2 class="log-card-title">${esc(name)}</h2><p class="log-card-sub">${esc(subtitle)}</p></div>
      <button class="remove-exercise" type="button" data-action="remove-exercise"
        aria-label="${esc(t("log.removeExercise", { name }))}">${icon("x")}</button>
    </header>
    <div class="set-header"><span>${esc(t("log.colSet"))}</span><span>${esc(t("log.colReps"))}</span><span>${esc(t("log.colWeight"))}</span></div>
    ${logged.sets.map((set, index) => setRowHTML(set, index, name, logged.sets.length === 1)).join("")}
    <footer class="log-card-foot"><button class="add-set-button" type="button" data-action="add-set">${icon("plus")}${esc(t("log.addSet"))}</button></footer>
  </article>`;
}

function setRowHTML(set, index, name, last) {
  const params = { n: number(index + 1), name };
  return `<div class="set-row" data-set="${index}">
    <span class="set-number">${params.n}</span>
    <div class="stepper">
      <button type="button" class="step-button" data-action="step-reps" data-delta="-1"
        aria-label="${esc(t("log.decreaseReps", params))}">${icon("minus")}</button>
      <input type="number" class="stepper-input" data-field="reps" inputmode="numeric" min="1" max="${MAX_REPS}" step="1"
        value="${set.reps}" aria-label="${esc(t("log.setRepsAria", params))}">
      <button type="button" class="step-button" data-action="step-reps" data-delta="1"
        aria-label="${esc(t("log.increaseReps", params))}">${icon("plus")}</button>
    </div>
    <input type="number" class="weight-input" data-field="weight" inputmode="decimal" min="0" max="${MAX_WEIGHT}" step="any"
      placeholder="—" value="${plainWeight(set.weight)}" aria-label="${esc(t("log.setWeightAria", params))}">
    <button class="remove-set" type="button" data-action="remove-set" ${last ? "disabled" : ""}
      aria-label="${esc(t("log.removeSet", params))}">${icon("x")}</button>
  </div>`;
}
