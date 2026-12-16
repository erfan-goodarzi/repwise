import { api } from "./js/api.js";
import { getEls } from "./js/dom.js";
import { applyStaticText, loadMessages, t, toggleLanguage } from "./js/i18n.js";
import { createRouter } from "./js/router.js";
import { createSessionSaves } from "./js/session-saves.js";
import { normalizeData } from "./js/store.js";
import { createToast, emptyState } from "./js/ui.js";
import { escapeHTML, todayISO } from "./js/utils.js";
import { createLog } from "./js/screens/log.js";
import { createProgress } from "./js/screens/progress.js";
import { createExercises } from "./js/screens/exercises.js";

const els = getEls();
const state = {
  data: { exercises: [], sessions: [] },
  loaded: false,
  screen: "log",
  logDate: todayISO(),
};

const toast = createToast(els);
const saves = createSessionSaves(state, els, toast);
const log = createLog({ els, state, saves, toast });
const screens = {
  log,
  progress: createProgress({ els, state, log }),
  exercises: createExercises({ els, state, toast }),
};
const router = createRouter(els, state, screens, saves.flushLogSave);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") saves.flushLogSave();
});
window.addEventListener("pagehide", saves.flushLogSave);

els.langToggle.addEventListener("click", () => {
  if (!state.loaded) return;
  toggleLanguage();
  applyStaticText(els);
  router.render();
});

const loadingHTML = els.loading.innerHTML;
async function start() {
  els.loading.innerHTML = loadingHTML;
  try {
    await loadMessages();
    applyStaticText(els);
    const data = await api("/api/data");
    if (!Array.isArray(data?.exercises) || !Array.isArray(data?.sessions)) {
      throw new Error("Invalid app data");
    }
    state.data = normalizeData(data);
    router.render();
    state.loaded = true;
    els.loading.hidden = true;
  } catch (error) {
    console.error(error);
    const translated = (key, fallback) => t(key) === key ? fallback : t(key);
    els.loading.innerHTML = emptyState("alert",
      translated("load.errorTitle", "Couldn't load your log"),
      translated("load.errorText", "The local server did not answer."),
      `<button class="small-button" type="button">${escapeHTML(translated("load.retry", "Try again"))}</button>`);
    els.loading.querySelector("button").addEventListener("click", start, { once: true });
  }
}

start();
