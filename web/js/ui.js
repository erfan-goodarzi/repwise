import { t } from "./i18n.js";
import { escapeHTML, icon } from "./utils.js";

export function emptyState(symbol, title, description, link = "") {
  return `<div class="empty-state">
    <span class="empty-icon">${icon(symbol)}</span>
    <h3>${escapeHTML(title)}</h3><p>${escapeHTML(description)}</p>${link}
  </div>`;
}

export function createToast(els) {
  let timer;
  let action;
  function dismiss() {
    clearTimeout(timer);
    els.toast.hidden = true;
    action = null;
  }
  els.toastClose.addEventListener("click", dismiss);
  els.toastAction.addEventListener("click", () => {
    const run = action;
    dismiss();
    run?.();
  });
  return (message, { tone = "success", actionLabel = t("toast.undo"), onAction, duration = 5500 } = {}) => {
    clearTimeout(timer);
    action = onAction;
    els.toast.classList.toggle("tone-error", tone === "error");
    els.toastIcon.innerHTML = icon(tone === "error" ? "alert" : "check");
    els.toastMessage.textContent = message;
    els.toastAction.textContent = actionLabel;
    els.toastAction.hidden = !onAction;
    els.toast.hidden = false;
    timer = setTimeout(dismiss, duration);
  };
}
