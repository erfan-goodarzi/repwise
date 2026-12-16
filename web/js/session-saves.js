import { api } from "./api.js";
import { t } from "./i18n.js";
import { loggedPayloadForSession } from "./store.js";
import { escapeHTML } from "./utils.js";

export function createSessionSaves(state, els, showToast) {
  let logSaveTimer = null;
  let saveQueue = Promise.resolve();
  const pendingByDate = new Map();
  const failedByDate = new Set();

  function enqueueSessionWrite(date, payload) {
    pendingByDate.set(date, (pendingByDate.get(date) || 0) + 1);
    updateSaveStateUI();

    saveQueue = saveQueue.then(async () => {
      let failure = null;
      try {
        if (payload && payload.length) {
          await api(`/api/sessions/${encodeURIComponent(date)}`, {
            method: "PUT",
            body: { loggedExercises: payload },
            keepalive: true,
          });
          failedByDate.delete(date);
        } else {
          await api(`/api/sessions/${encodeURIComponent(date)}`, { method: "DELETE", keepalive: true });
          failedByDate.delete(date);
        }
      } catch (error) {
        failure = error;
      }

      const left = (pendingByDate.get(date) || 1) - 1;
      if (left > 0) pendingByDate.set(date, left);
      else pendingByDate.delete(date);

      if (failure) {
        failedByDate.add(date);
        if (!left) {
          showToast(t("save.failedToast"), {
            tone: "error",
            actionLabel: t("save.retry"),
            onAction: () => retrySave(date),
            duration: 8000,
          });
        }
      }

      updateSaveStateUI();
    });

    return saveQueue;
  }

  function saveStatus() {
    const pending = pendingByDate.get(state.logDate) || 0;
    if (logSaveTimer !== null || pending > 0) return "saving";
    if (failedByDate.has(state.logDate)) return "error";
    return "saved";
  }

  function updateSaveStateUI() {
    if (!els.saveState) return;
    const status = saveStatus();
    els.saveState.classList.toggle("is-saving", status === "saving");
    els.saveState.classList.toggle("is-error", status === "error");
    if (status === "saving") {
      els.saveState.innerHTML = `<span class="save-dot"></span><span>${escapeHTML(t("save.saving"))}</span>`;
    } else if (status === "error") {
      els.saveState.innerHTML = `<span class="save-dot"></span><span>${escapeHTML(t("save.notSaved"))}</span><button type="button" class="save-retry" data-action="retry-save">${escapeHTML(t("save.retry"))}</button>`;
    } else {
      els.saveState.innerHTML = `<span class="save-dot"></span><span>${escapeHTML(t("save.saved"))}</span>`;
    }
  }

  // Typing batches for ~220 ms; every other Log change saves right away.
  function scheduleLogSave() {
    if (logSaveTimer !== null) clearTimeout(logSaveTimer);
    logSaveTimer = setTimeout(() => {
      logSaveTimer = null;
      enqueueSessionWrite(state.logDate, loggedPayloadForSession(state, state.logDate));
    }, 220);
    updateSaveStateUI();
  }

  function flushLogSave() {
    if (logSaveTimer !== null) {
      clearTimeout(logSaveTimer);
      logSaveTimer = null;
      enqueueSessionWrite(state.logDate, loggedPayloadForSession(state, state.logDate));
    }
    updateSaveStateUI();
  }

  function saveLogNow() {
    if (logSaveTimer !== null) {
      clearTimeout(logSaveTimer);
      logSaveTimer = null;
    }
    enqueueSessionWrite(state.logDate, loggedPayloadForSession(state, state.logDate));
  }

  function retrySave(date) {
    if (!failedByDate.has(date)) return;
    if (date === state.logDate) saveLogNow();
    else enqueueSessionWrite(date, loggedPayloadForSession(state, date));
  }

  function retryCurrentSave() {
    retrySave(state.logDate);
  }

  return { enqueueSessionWrite, updateSaveStateUI, scheduleLogSave, flushLogSave, saveLogNow, retryCurrentSave };
}
