import { FLAT_BAND, STATUS_ICON, STATUS_ORDER } from "../config.js";
import { count, dateText, number, setText } from "../format.js";
import { isRTL, locale, t } from "../i18n.js";
import { activeExercises, setsForExercise, sortedSessions, statsFromSets } from "../store.js";
import { emptyState } from "../ui.js";
import { addDaysISO, escapeHTML as esc, formatSignedPercent, icon, todayISO } from "../utils.js";

function comparison(state, period) {
  const today = todayISO();
  const recentStart = addDaysISO(today, -29);
  const previousStart = addDaysISO(today, -59);
  const previousEnd = addDaysISO(today, -30);
  const sessions = sortedSessions(state, true).filter((session) => session.date <= today);
  const recent = sessions.filter((session) => session.date >= recentStart);
  const previous = sessions.filter((session) => session.date >= previousStart && session.date <= previousEnd);
  const options = { month: "short", day: "numeric" };
  const range = (start, end) => t("date.range", { start: dateText(start, options), end: dateText(end, options) });
  const detail = period === "month" ? t("trend.rangeMonth", {
    current: range(recentStart, today),
    previous: range(previousStart, previousEnd),
    currentSessions: count(recent.length, "session"), previousSessions: count(previous.length, "session"),
  }) : t("trend.eachExercise");

  const cards = [];
  const inactive = [];
  const totals = { up: 0, flat: 0, down: 0, new: 0 };
  for (const exercise of activeExercises(state)) {
    const trained = sessions.filter((session) => setsForExercise(session, exercise.id).length > 0);
    const currentGroup = period === "month" ? recent : trained.slice(0, 1);
    const previousGroup = period === "month" ? previous : trained.slice(1, 2);
    const stats = (group) => statsFromSets(group.flatMap((session) => setsForExercise(session, exercise.id)));
    const current = stats(currentGroup);
    const before = stats(previousGroup);
    if (!current.best) {
      if (period === "month" && trained.length) inactive.push({ exercise, date: trained[0].date });
      continue;
    }
    const change = before.best ? (current.best.load / before.best.load - 1) * 100 : null;
    const status = change === null ? "new" : Math.abs(change) < FLAT_BAND ? "flat" : change > 0 ? "up" : "down";
    totals[status]++;
    cards.push({ exercise, current, before, change, status });
  }
  cards.sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
  return { cards, inactive, totals, detail };
}

function cardHTML({ exercise, current, before, change, status }, period) {
  const label = status === "up" || status === "down" ? formatSignedPercent(change, locale(), isRTL()) : t(`status.${status}`);
  const earlier = before.best ? t("card.was", { set: setText(before.best) }) : t("card.noEarlierSet");
  const reps = t(before.best ? "card.totalRepsBoth" : "card.totalRepsOne", {
    current: number(current.totalReps), previous: number(before.totalReps),
  });
  return `<button type="button" class="trend-card ${status}" data-action="view-chart" data-id="${esc(exercise.id)}">
    <span class="trend-card-top"><span class="trend-badge">${icon(STATUS_ICON[status])}${esc(t(`status.${status}`))}</span></span>
    <span class="trend-name">${esc(exercise.name)}</span>
    <span class="trend-change-row"><span class="trend-change">${esc(label)}</span>
      <span class="trend-vs">${esc(t(period === "month" ? "card.vsWindow" : "card.vsSession"))}</span></span>
    <span class="trend-detail">${esc(t("card.bestSet"))} <strong>${esc(setText(current.best))}</strong> <span class="was">${esc(earlier)}</span></span>
    <span class="trend-foot"><span class="trend-foot-copy">${esc(reps)}</span>
      <span class="trend-link">${esc(t("card.viewChart"))}${icon("arrow-right")}</span></span>
  </button>`;
}

export function renderSummary(panel, state, period) {
  const { cards, inactive, totals, detail } = comparison(state, period);
  const tone = totals.up > totals.down ? "up" : totals.down > totals.up ? "down" : cards.length && totals.new === cards.length ? "new" : "flat";
  const headline = !cards.length ? "nothing" : { up: "up", down: "down", flat: "steady", new: "baseline" }[tone];
  const counts = Object.entries(totals).filter(([, value]) => value).map(([status, value]) => {
    const key = `trend.count${status[0].toUpperCase()}${status.slice(1)}`;
    return `<span class="count ${status}">${icon(STATUS_ICON[status])}${esc(t(key, { n: number(value) }))}</span>`;
  }).join("");
  panel.innerHTML = `<div class="trend-hero tone-${tone}">
    <div class="trend-copy">
      <p class="eyebrow">${esc(t(period === "month" ? "trend.eyebrowMonth" : "trend.eyebrowSession"))}</p>
      <h2 class="trend-headline">${esc(t(`headline.${headline}`))}</h2>
      <div class="trend-counts">${counts}</div><p class="trend-range">${esc(detail)}</p>
    </div>
    <div class="trend-controls"><div class="segmented period-toggle" role="group" aria-label="${esc(t("trend.periodAria"))}">
      <button type="button" data-action="period" data-period="month" aria-pressed="${period === "month"}">${esc(t("trend.periodMonth"))}</button>
      <button type="button" data-action="period" data-period="session" aria-pressed="${period === "session"}">${esc(t("trend.periodSession"))}</button>
    </div></div></div>
    ${cards.length ? `<div class="trend-grid">${cards.map((card) => cardHTML(card, period)).join("")}</div>`
      : emptyState("progress", t("empty.noCompareTitle"), t(period === "month" ? "empty.monthText" : "empty.sessionText"),
        `<a class="inline-link" href="#log">${esc(t("empty.logWorkout"))}</a>`)}
    ${inactive.length ? `<div class="trend-inactive"><h3 class="trend-inactive-title">${esc(t("inactive.title"))}</h3>
      ${inactive.map(({ exercise, date }) => `<span class="inactive-chip"><strong>${esc(exercise.name)}</strong>
        <span>${esc(t("inactive.last", { date: dateText(date) }))}</span></span>`).join("")}</div>` : ""}`;
}
