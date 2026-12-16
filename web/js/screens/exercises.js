import { api } from "../api.js";
import { MAX_REPS, MAX_WEIGHT } from "../config.js";
import { exerciseSpec, number } from "../format.js";
import { t } from "../i18n.js";
import { getExercise, normalizeExercise, replaceExerciseInState } from "../store.js";
import { emptyState } from "../ui.js";
import { escapeHTML as esc, icon, normalizeWeight, plainWeight } from "../utils.js";
import { createGroups } from "./groups.js";

export function createExercises({ els, state, toast }) {
  const groups = createGroups({ state, toast });
  els.exerciseReps.max = MAX_REPS;
  els.exerciseWeight.max = MAX_WEIGHT;
  let editingId = null;
  let busy = false;

  function formMode() {
    els.exerciseFormPanel.classList.toggle("is-editing", Boolean(editingId));
    els.exerciseFormTitle.textContent = t(editingId ? "form.titleEdit" : "form.titleNew");
    els.exerciseFormCancel.hidden = !editingId;
    els.exerciseSubmit.textContent = t(busy ? "form.submitSaving" : editingId ? "form.submitEdit" : "form.submitNew");
    for (const control of els.exerciseForm.elements) control.disabled = busy;
  }

  function formError(message = "") {
    els.exerciseFormError.textContent = message;
    els.exerciseFormError.hidden = !message;
  }

  function edit(exercise, focus = false) {
    if (busy) return;
    editingId = exercise?.id ?? null;
    els.exerciseName.value = exercise?.name ?? "";
    els.exerciseSets.value = exercise?.defaultSets ?? 3;
    els.exerciseReps.value = exercise?.defaultReps ?? 10;
    els.exerciseWeight.value = plainWeight(exercise?.defaultWeight);
    formError();
    formMode();
    if (focus) els.exerciseName.focus();
  }

  function card(exercise) {
    const id = esc(exercise.id);
    const actions = exercise.archived
      ? `<button type="button" class="small-button" data-action="restore" data-id="${id}">${esc(t("exercises.restore"))}</button>`
      : `<button type="button" class="small-button" data-action="edit" data-id="${id}">
          ${icon("edit")}${esc(t("exercises.edit"))}</button>
         <button type="button" class="small-button danger icon-only" data-action="archive" data-id="${id}"
           aria-label="${esc(t("exercises.deleteAria", { name: exercise.name }))}">${icon("trash")}</button>`;
    return `<article class="exercise-card${exercise.archived ? " is-removed" : ""}">
      <div class="exercise-info"><h3 class="exercise-name">${esc(exercise.name)}</h3>
        <p class="exercise-spec">${esc(exerciseSpec(exercise))}</p></div>
      <div class="exercise-actions">${actions}</div></article>`;
  }

  function render() {
    groups.render();
    const active = state.data.exercises.filter((exercise) => !exercise.archived);
    const archived = state.data.exercises.filter((exercise) => exercise.archived);
    const wasOpen = els.exerciseList.querySelector("details")?.open;
    els.exerciseCount.textContent = number(active.length);
    els.exerciseList.innerHTML = active.map(card).join("") || emptyState(
      "exercises", t("exercises.emptyTitle"), t("exercises.emptyText"));
    if (archived.length) {
      els.exerciseList.insertAdjacentHTML("beforeend", `<details class="removed-block" ${wasOpen ? "open" : ""}>
        <summary>${esc(t("exercises.removedTitle"))} · ${number(archived.length)}${icon("chevron-down", "removed-chevron")}</summary>
        <p class="removed-note">${esc(t("exercises.removedNote"))}</p>
        ${archived.map(card).join("")}</details>`);
    }
    formMode();
  }

  const pending = new Set();
  async function setArchived(exercise, archived) {
    const id = exercise.id;
    if (pending.has(id) || (busy && editingId === id)) return;
    pending.add(id);
    try {
      const path = `/api/exercises/${encodeURIComponent(id)}`;
      let updated;
      if (archived) {
        await api(path, { method: "DELETE" });
        updated = { ...exercise, archived: true };
      } else {
        updated = normalizeExercise(await api(`${path}/restore`, { method: "POST" }));
      }
      replaceExerciseInState(state, updated);
      if (archived) {
        if (editingId === id) edit(null);
        toast(t("exercises.removedToast", { name: exercise.name }), { onAction: () => setArchived(updated, false) });
      }
      if (state.screen === "exercises") render();
    } catch (error) {
      toast(error.message, { tone: "error" });
    } finally {
      pending.delete(id);
    }
  }

  els.screens.exercises.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button || busy) return;
    const exercise = getExercise(state, button.dataset.id);
    switch (button.dataset.action) {
      case "new-exercise": edit(null, true); break;
      case "cancel-exercise-edit": edit(null); break;
      case "edit": if (exercise) edit(exercise, true); break;
      case "archive": if (exercise) setArchived(exercise, true); break;
      case "restore": if (exercise) setArchived(exercise, false); break;
      case "form-step": {
        const input = button.dataset.field === "sets" ? els.exerciseSets : els.exerciseReps;
        const value = Math.max(1, (input.valueAsNumber || 1) + Number(button.dataset.delta));
        input.value = input.max ? Math.min(value, Number(input.max)) : value;
        break;
      }
    }
  });

  els.exerciseForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || pending.has(editingId)) return;
    const name = els.exerciseName.value.trim();
    const defaultSets = els.exerciseSets.valueAsNumber;
    const defaultReps = els.exerciseReps.valueAsNumber;
    const weight = els.exerciseWeight.valueAsNumber;
    const invalid = [
      [!name, "name", els.exerciseName],
      [!Number.isSafeInteger(defaultSets) || defaultSets < 1, "sets", els.exerciseSets],
      [!els.exerciseReps.validity.valid, "reps", els.exerciseReps],
      [!els.exerciseWeight.validity.valid, "weight", els.exerciseWeight],
    ].find(([failed]) => failed);
    if (invalid) {
      formError(t(`validate.${invalid[1]}`, { max: number(Number(invalid[2].max)) }));
      invalid[2].focus();
      return;
    }
    busy = true;
    formError();
    formMode();
    try {
      const suffix = editingId ? `/${encodeURIComponent(editingId)}` : "";
      const result = await api(`/api/exercises${suffix}`, {
        method: editingId ? "PUT" : "POST",
        body: { name, defaultSets, defaultReps, defaultWeight: normalizeWeight(weight) },
      });
      replaceExerciseInState(state, normalizeExercise(result));
      busy = false;
      edit(null);
      render();
    } catch (error) {
      formError(error.message);
    } finally {
      busy = false;
      formMode();
    }
  });

  return { render };
}
