import { count, dateText, number, setText } from "../format.js";
import { isRTL, locale, t } from "../i18n.js";
import { getExercise } from "../store.js";
import { emptyState } from "../ui.js";
import { escapeHTML as esc, icon, prefersReducedMotion, todayISO } from "../utils.js";
import { chartData } from "./chart-data.js";
import { filterBar } from "./progress-filter.js";

function cardHTML(config, subtitle) {
  const title = t(`chart.${config.title}`);
  const label = t("charts.aria", { title });
  const content = config.data.length
    ? `<canvas role="img" aria-label="${esc(label)}">${esc(label)}</canvas>`
    : `<div class="chart-empty"><div>${icon("progress")}${esc(t(`charts.${config.empty ?? "noSets"}`))}</div></div>`;
  return `<article class="chart-card" data-chart="${config.title}">
    <header class="chart-head"><div><h3 class="chart-title">${esc(title)}</h3>
      <p class="chart-sub">${esc(subtitle)}</p></div>
      <span class="chart-dot" style="--dot:${config.color}" aria-hidden="true"></span></header>
    <div class="chart-canvas-wrap">${content}</div>
  </article>`;
}

const valueLabels = {
  totalReps: "repsLabel", best: "bestLoadLabel", topWeight: "topWeightLabel",
  totalWeight: "totalWeightLabel", totalSets: "setsLabel", sessions: "sessionsLabel",
};

function chartFill({ chart }, color, bar) {
  const { ctx, chartArea } = chart;
  if (!chartArea) return color + (bar ? "cc" : "1f");
  const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
  gradient.addColorStop(0, color + (bar ? "f5" : "4d"));
  if (!bar) gradient.addColorStop(0.62, color + "12");
  gradient.addColorStop(1, color + (bar ? "80" : "00"));
  return gradient;
}

function tooltipFooter(config, point) {
  switch (config.title) {
    case "repsSession": return t("charts.setsThatDay", { sets: count(point.totalSets, "set") });
    case "bestSet": return t("charts.setDetail", { set: setText(point.best) });
    case "weight": return t("charts.weightFootnote");
    case "totalWeightSession":
    case "totalWeightWeek": return t("charts.totalWeightFootnote");
    default: return "";
  }
}

function chartOptions(config, font, currentYear) {
  const { color, data, key, weekly } = config;
  const bar = config.bar || weekly;
  const dateOptions = { month: "short", day: "numeric" };
  if (data.some((point) => !point.date.startsWith(currentYear))) dateOptions.year = "numeric";
  const tickFont = { family: font, size: 11 };
  const axisNumber = new Intl.NumberFormat(locale(), { notation: "compact", maximumFractionDigits: 1 });
  return {
    type: bar ? "bar" : "line",
    data: {
      labels: data.map((point) => dateText(point.date, dateOptions)),
      datasets: [{
        data: data.map((point) => key === "best" ? point.best.load : point[key]),
        backgroundColor: (context) => chartFill(context, color, bar),
        ...(bar ? {
          hoverBackgroundColor: color, borderRadius: 7, borderSkipped: false, maxBarThickness: 28,
        } : {
          borderColor: color, borderWidth: 2.4, tension: 0.32, fill: Boolean(config.fill),
          pointRadius: 2.6, pointHoverRadius: 5, pointBackgroundColor: color,
          pointBorderColor: "#0d1518", pointBorderWidth: 1.5,
        }),
      }],
    },
    options: {
      locale: locale(),
      maintainAspectRatio: false,
      animation: prefersReducedMotion() ? false : { duration: 360, easing: "easeOutQuart" },
      interaction: { mode: "index", intersect: false },
      layout: { padding: { top: 4 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          rtl: isRTL(), textDirection: isRTL() ? "rtl" : "ltr",
          titleFont: { family: font }, bodyFont: { family: font }, footerFont: { family: font },
          backgroundColor: "#142025", titleColor: "#f4f7f5", bodyColor: "#d0dde1", footerColor: "#a0b3bc",
          borderColor: "#ffffff21", borderWidth: 1, cornerRadius: 12, padding: 12, displayColors: false,
          callbacks: {
            title: ([item]) => {
              const date = dateText(data[item.dataIndex].date);
              return weekly ? t("charts.weekOf", { date }) : date;
            },
            label: (item) => t(`charts.${valueLabels[key]}`, { value: number(item.parsed.y, 2) }),
            footer: ([item]) => tooltipFooter(config, data[item.dataIndex]),
          },
        },
      },
      scales: {
        x: { reverse: isRTL(), border: { display: false }, grid: { display: false },
          ticks: { color: "#95a8b1", font: tickFont, maxRotation: 0, maxTicksLimit: 6, padding: 7 } },
        y: { beginAtZero: bar || Boolean(config.fill), position: isRTL() ? "right" : "left",
          border: { display: false }, grid: { color: "#e8f4f811" },
          ticks: { color: "#95a8b1", font: tickFont, maxTicksLimit: 5, padding: 7, callback: (value) => axisNumber.format(value) } },
      },
    },
  };
}

export function createCharts(panel) {
  let instances = [];
  let generation = 0;

  function destroy() {
    generation++;
    for (const chart of instances) chart.destroy();
    instances = [];
  }

  function render(state, selection, range) {
    destroy();
    if (!window.Chart) {
      panel.innerHTML = emptyState("progress", t("charts.loadErrorTitle"), t("charts.loadErrorText"));
      return;
    }
    const allExercises = t("charts.allExercises");
    const exercise = selection === "all" ? null : getExercise(state, selection);
    const subtitle = exercise ? exercise.name + (exercise.archived ? t("charts.removedSuffix") : "") : allExercises;
    const selected = exercise?.id ?? "all";
    const configs = chartData(state, selected, range);
    const filter = filterBar(state, "chart", selected, range, t("charts.focusNote"));
    if (!configs.some((config) => config.data.length)) {
      panel.innerHTML = filter + (range === "all" ? emptyState("progress", t("charts.emptyTitle"), t("charts.emptyText"))
        : emptyState("progress", t("filter.emptyTitle"), t("filter.emptyText")));
      return;
    }
    panel.innerHTML = filter
      + `<div class="chart-grid">${configs.map((config) =>
        cardHTML(config, config.key === "sessions" ? allExercises : subtitle)).join("")}</div>`;
    const current = generation;
    const currentYear = todayISO().slice(0, 4);
    const font = getComputedStyle(panel).fontFamily;
    const fonts = isRTL() && document.fonts ? document.fonts.load('400 15px "Vazirmatn"') : Promise.resolve();
    fonts.catch(() => []).then(() => {
      if (current !== generation) return;
      for (const config of configs) {
        const canvas = panel.querySelector(`[data-chart="${config.title}"] canvas`);
        if (canvas) instances.push(new window.Chart(canvas, chartOptions(config, font, currentYear)));
      }
    });
  }

  return { render, destroy };
}
