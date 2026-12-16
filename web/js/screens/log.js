import { MAX_REPS, MOBILE_QUERY } from "../config.js";
import { number } from "../format.js";
import { t } from "../i18n.js";
import {
  activeGroupExercises, defaultSetsFor, ensureSession, findLoggedExercise, getExercise, getSession,
  lastLoggedBefore, loggedPayloadForSession, removeSessionFromState,
} from "../store.js";
import { addDaysISO, deepClone, isMobile, isValidISODate, plainWeight, todayISO } from "../utils.js";
import { renderLog, renderPickerResults } from "./log-view.js";
import { createDatePicker } from "./date-picker.js";

export function createLog({ els, state, saves, toast }) {
  let pickerOpen = !isMobile(MOBILE_QUERY);
  let pickerQuery = "";

  function render() {
    renderLog(els, state, pickerOpen, pickerQuery);
    saves.updateSaveStateUI();
  }

  function showDate(date) {
    if (!isValidISODate(date) || date > todayISO()) return;
    saves.flushLogSave();
    state.logDate = date;
    if (state.screen === "log") render();
  }

  const datePicker = createDatePicker(els.datePicker, showDate);
  els.datePickerToggle.addEventListener("click", () => datePicker.open(state.logDate));
  els.datePicker.addEventListener("close", () => {
    if (state.screen === "log") els.datePickerToggle.focus();
  });

  function editDate(date) {
    showDate(date);
    if (location.hash !== "#log") location.hash = "log";
  }

  function restore(date, loggedExercises) {
    saves.flushLogSave();
    ensureSession(state, date).loggedExercises = loggedExercises;
    saves.enqueueSessionWrite(date, loggedPayloadForSession(state, date));
    if (state.screen === "log") render();
  }

  function deleteWorkout(date, onChange = render) {
    const previous = getSession(state, date);
    if (!previous) return;
    saves.flushLogSave();
    removeSessionFromState(state, date);
    saves.enqueueSessionWrite(date, null);
    onChange();
    toast(t("toast.workoutDeleted"), {
      onAction: () => {
        if (getSession(state, date)) {
          toast(t("toast.dateHasWorkout"), { tone: "error" });
          return;
        }
        restore(date, previous.loggedExercises);
        if (state.screen === "progress") onChange();
      },
    });
  }

  function pick(exercises) {
    const existing = getSession(state, state.logDate);
    const missing = exercises.filter(({ id }) => !findLoggedExercise(existing, id));
    if (missing.length) {
      const session = ensureSession(state, state.logDate);
      for (const exercise of missing) {
        const sets = lastLoggedBefore(state, exercise.id, state.logDate)?.sets;
        session.loggedExercises.push({ exerciseId: exercise.id, sets: sets?.length ? sets : defaultSetsFor(exercise) });
      }
      saves.saveLogNow();
      render();
    }
    const first = missing[0] ?? exercises[0];
    if (!first) return;
    const card = [...els.sessionExercises.children].find((item) => item.dataset.exercise === first.id);
    card?.scrollIntoView({ block: "nearest" });
  }

  function removeExercise(session, logged) {
    const date = state.logDate;
    const index = session.loggedExercises.indexOf(logged);
    session.loggedExercises.splice(index, 1);
    if (!session.loggedExercises.length) removeSessionFromState(state, date);
    saves.saveLogNow();
    render();
    const name = getExercise(state, logged.exerciseId)?.name ?? logged.exerciseId;
    toast(t("log.removedToast", { name }), {
      onAction: () => {
        const existing = getSession(state, date)?.loggedExercises ?? [];
        if (existing.some((item) => item.exerciseId === logged.exerciseId)) return;
        const restored = [...existing];
        restored.splice(index, 0, logged);
        restore(date, restored);
      },
    });
  }

  const actions = {
    "prev-day": () => showDate(addDaysISO(state.logDate, -1)),
    "next-day": () => showDate(addDaysISO(state.logDate, 1)),
    today: () => showDate(todayISO()),
    "retry-save": saves.retryCurrentSave,
    "toggle-picker": () => {
      pickerOpen = !pickerOpen;
      els.pickerCard.classList.toggle("is-open", pickerOpen);
      els.pickerToggle.setAttribute("aria-expanded", String(pickerOpen));
      els.pickerBody.hidden = !pickerOpen;
    },
    pick: (button) => {
      const exercise = getExercise(state, button.dataset.id);
      if (exercise && !exercise.archived) pick([exercise]);
    },
    "pick-group": (button) => {
      const group = state.data.groups.find(({ id }) => id === button.dataset.id);
      if (group) pick(activeGroupExercises(group, state.data.exercises));
    },
    "delete-workout": () => deleteWorkout(state.logDate),
    "remove-exercise": (button, session, logged) => removeExercise(session, logged),
    "step-reps": (button, session, logged, index) => {
      const set = logged.sets[index];
      const reps = Math.min(MAX_REPS, Math.max(1, set.reps + Number(button.dataset.delta)));
      if (set.reps === reps) return;
      set.reps = reps;
      button.closest(".stepper").querySelector("input").value = set.reps;
      saves.saveLogNow();
    },
    "add-set": (button, session, logged) => {
      logged.sets.push(deepClone(logged.sets.at(-1) ?? { reps: 1, weight: null }));
      saves.saveLogNow();
      render();
    },
    "remove-set": (button, session, logged, index) => {
      if (logged.sets.length <= 1) return;
      logged.sets.splice(index, 1);
      saves.saveLogNow();
      render();
    },
  };

  function context(element) {
    const session = getSession(state, state.logDate);
    const id = element.closest("[data-exercise]")?.dataset.exercise;
    return [session, findLoggedExercise(session, id), Number(element.closest("[data-set]")?.dataset.set)];
  }

  els.screens.log.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (button && !button.disabled) actions[button.dataset.action]?.(button, ...context(button));
  });
  els.pickerBody.addEventListener("input", (event) => {
    pickerQuery = event.target.value;
    renderPickerResults(els, state, getSession(state, state.logDate), pickerQuery);
  });

  els.sessionExercises.addEventListener("input", (event) => {
    const input = event.target;
    const field = input.dataset.field;
    if (!field) return;
    const [, logged, index] = context(input);
    const value = input.valueAsNumber;
    const valid = input.validity.valid && (field === "weight" || Number.isSafeInteger(value));
    input.classList.toggle("is-invalid", !valid);
    if (!valid) return;
    logged.sets[index][field] = field === "weight" && !(value > 0) ? null : value;
    saves.scheduleLogSave();
  });

  els.sessionExercises.addEventListener("focusout", (event) => {
    const input = event.target;
    const field = input.dataset.field;
    if (!field) return;
    if (input.classList.contains("is-invalid")) {
      toast(t(`validate.${field}`, { max: number(Number(input.max)) }), { tone: "error" });
    }
    const [, logged, index] = context(input);
    const set = logged?.sets[index];
    if (set) input.value = plainWeight(set[field]);
    input.classList.remove("is-invalid");
  });

  return { render, editDate, deleteWorkout, leave: datePicker.close };
}
