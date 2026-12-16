import { renderSummary } from "./summary.js";
import { createCharts } from "./charts.js";
import { renderHistory } from "./history.js";

export function createProgress({ els, state, log }) {
  const charts = createCharts(els.progressCharts);
  const view = { tab: "summary", period: "month", chartExercise: "all", historyExercise: "all" };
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
    if (current === "charts") charts.render(state, view.chartExercise);
    if (current === "history") renderHistory(els.progressHistory, state, view.historyExercise);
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
        view.chartExercise = button.dataset.id;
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
    if (event.target.id === "chart-exercise") view.chartExercise = event.target.value;
    else if (event.target.id === "history-exercise") view.historyExercise = event.target.value;
    else return;
    render();
  });

  return { render, leave: charts.destroy };
}
