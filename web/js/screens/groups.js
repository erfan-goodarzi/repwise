import { api } from "../api.js";
import { t } from "../i18n.js";
import { activeExercises, activeGroupExercises } from "../store.js";
import { escapeHTML as esc, icon } from "../utils.js";

export function createGroups({ state, toast }) {
  const list = document.getElementById("group-list");
  const trigger = document.getElementById("new-group");
  const dialog = document.getElementById("group-dialog");
  const form = document.getElementById("group-form");
  const title = document.getElementById("group-dialog-title");
  const input = form.elements.namedItem("name");
  const options = document.getElementById("group-options");
  const error = document.getElementById("group-error");
  const pending = new Set();
  let editing = null;
  let busy = false;

  function render() {
    trigger.disabled = !activeExercises(state).length;
    list.innerHTML = state.data.groups.map((group) => {
      const members = activeGroupExercises(group, state.data.exercises).map(({ name }) => name);
      return `<article class="exercise-card">
        <div class="exercise-info"><h3 class="exercise-name">${esc(group.name)}</h3>
          <p class="exercise-spec">${esc(members.join(" · ") || t("groups.noActive"))}</p></div>
        <div class="exercise-actions">
          <button type="button" class="small-button" data-group-action="edit" data-id="${esc(group.id)}">
            ${icon("edit")}${esc(t("exercises.edit"))}</button>
          <button type="button" class="small-button danger icon-only" data-group-action="delete" data-id="${esc(group.id)}"
            aria-label="${esc(t("groups.delete", { name: group.name }))}">${icon("trash")}</button>
        </div>
      </article>`;
    }).join("") || `<p class="groups-note">${esc(t("groups.empty"))}</p>`;
  }

  function showError(message = "") {
    error.textContent = message;
    error.hidden = !message;
  }

  function open(group = null) {
    if (dialog.open) return;
    editing = group;
    const selected = new Set(group?.exerciseIds);
    title.textContent = t(group ? "groups.edit" : "groups.new");
    input.value = group?.name ?? "";
    options.innerHTML = state.data.exercises
      .filter((exercise) => !exercise.archived || selected.has(exercise.id))
      .map((exercise) => `<label class="group-option">
        <input type="checkbox" name="exercise" value="${esc(exercise.id)}" ${selected.has(exercise.id) ? "checked" : ""}>
        <span>${esc(exercise.name + (exercise.archived ? t("charts.removedSuffix") : ""))}</span>
      </label>`).join("");
    showError();
    dialog.showModal();
    input.focus();
  }

  function save(group, id) {
    return api(id ? `/api/groups/${encodeURIComponent(id)}` : "/api/groups", {
      method: id ? "PUT" : "POST",
      body: { name: group.name, exerciseIds: group.exerciseIds },
    });
  }

  async function remove(group) {
    if (pending.has(group.id)) return;
    pending.add(group.id);
    try {
      await api(`/api/groups/${encodeURIComponent(group.id)}`, { method: "DELETE" });
      state.data.groups = state.data.groups.filter(({ id }) => id !== group.id);
      render();
      toast(t("groups.removed", { name: group.name }), { onAction: async () => {
        try {
          state.data.groups.push(await save(group));
          render();
        } catch (failure) {
          toast(failure.message, { tone: "error" });
        }
      } });
    } catch (failure) {
      toast(failure.message, { tone: "error" });
    } finally {
      pending.delete(group.id);
    }
  }

  trigger.addEventListener("click", () => open());
  list.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-group-action]");
    if (!button || pending.has(button.dataset.id)) return;
    const group = state.data.groups.find(({ id }) => id === button.dataset.id);
    if (!group) return;
    if (button.dataset.groupAction === "edit") open(group);
    else remove(group);
  });
  dialog.querySelector('[data-group-action="close"]').addEventListener("click", () => dialog.close());
  dialog.addEventListener("cancel", (event) => { if (busy) event.preventDefault(); });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    const name = input.value.trim();
    if (!name) {
      showError(t("groups.nameRequired"));
      input.focus();
      return;
    }
    const selected = new Set(new FormData(form).getAll("exercise"));
    if (!selected.size) {
      showError(t("groups.selectExercise"));
      options.querySelector("input")?.focus();
      return;
    }
    const exerciseIds = (editing?.exerciseIds ?? []).filter((id) => selected.delete(id)).concat([...selected]);
    busy = true;
    for (const control of form.elements) control.disabled = true;
    try {
      const group = await save({ name, exerciseIds }, editing?.id);
      const index = state.data.groups.findIndex(({ id }) => id === group.id);
      if (index < 0) state.data.groups.push(group);
      else state.data.groups[index] = group;
      dialog.close();
      render();
    } catch (failure) {
      showError(failure.message);
    } finally {
      busy = false;
      for (const control of form.elements) control.disabled = false;
    }
  });

  return { render };
}
