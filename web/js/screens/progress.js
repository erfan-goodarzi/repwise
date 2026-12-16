import { renderSummary } from "./summary.js";
import { createCharts } from "./charts.js";
import { renderHistory } from "./history.js";

export function createProgress({ els, state, log }) {
  const charts = createCharts(els.progressCharts);
  const view = { tab: "summary", period: "month" };
  const filters = {
    chart: { exercise: "all", range: "all" },
    history: { exercise: "all", range: "all" },
  };
  const panels = {
    summary: els.progressSummary,
    charts: els.progressCharts,
    history: els.progressHistory,
  };

  function render() {
    const current = location.hash === "#history" ? "history" : view.tab;
    for (const [tab, panel] of Object.entries(panels)) panel.hidden = tab !== current;
    for (const button of els.progressTabs.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.tab === current));
    }
    if (current !== "charts") charts.destroy();
    if (current === "summary") renderSummary(els.progressSummary, state, view.period);
    if (current === "charts") charts.render(state, filters.chart.exercise, filters.chart.range);
    if (current === "history") renderHistory(els.progressHistory, state, filters.history.exercise, filters.history.range);
  }

  els.screens.progress.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    switch (button.dataset.action) {
      case "progress-tab": {
        const tab = button.dataset.tab;
        if (tab === "history") {
          if (location.hash !== "#history") location.hash = "history";
          return;
        }
        view.tab = tab;
        if (location.hash === "#history") {
          location.hash = "progress";
          return;
        }
        break;
      }
      case "period": view.period = button.dataset.period; break;
      case "view-chart":
        filters.chart.exercise = button.dataset.id;
        view.tab = "charts";
        break;
      case "edit-day": log.editDate(button.dataset.date); return;
      case "delete-day":
        log.deleteWorkout(button.dataset.date, () => {
          if (state.screen === "progress") render();
        });
        return;
      default: return;
    }
    render();
  });
  els.screens.progress.addEventListener("change", (event) => {
    const { id, value } = event.target;
    const [kind, field] = id.split("-");
    if (!Object.hasOwn(filters, kind) || !Object.hasOwn(filters[kind], field)) return;
    filters[kind][field] = value;
    render();
    document.getElementById(id)?.focus({ preventScroll: true });
  });

  return { render, leave: charts.destroy };
}
