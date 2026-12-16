import { isRTL } from "../i18n.js";
import { setsForExercise, sortedSessions, statsFromSets } from "../store.js";
import { addDaysISO, parseISO, todayISO } from "../utils.js";

function startOfWeek(date) {
  const start = isRTL() ? 6 : 1;
  return addDaysISO(date, -((parseISO(date).getDay() - start + 7) % 7));
}

function weeklyTotals(points, end) {
  if (!points.length) return [];
  const weeks = new Map();
  for (let date = startOfWeek(points[0].date); date <= end; date = addDaysISO(date, 7)) {
    weeks.set(date, { date, totalReps: 0, totalWeight: 0, sessions: 0 });
  }
  for (const point of points) {
    const week = weeks.get(startOfWeek(point.date));
    week.totalReps += point.totalReps ?? 0;
    week.totalWeight += point.totalWeight ?? 0;
    week.sessions++;
  }
  return [...weeks.values()];
}

export function chartData(state, exercise) {
  const today = todayISO();
  const sessions = sortedSessions(state).filter((session) => session.date <= today);
  const points = sessions.map((session) => ({
    date: session.date,
    ...statsFromSets(setsForExercise(session, exercise)),
  })).filter((point) => point.totalSets);
  const weighted = points.filter((point) => point.topWeight !== null);
  const end = startOfWeek(today);
  const weekly = weeklyTotals(points, end);
  const allWeeks = weeklyTotals(sessions, end);
  return [
    { title: "repsSession", data: points, key: "totalReps", color: "#c7f36a", fill: true },
    { title: "bestSet", data: points, key: "best", color: "#86bdff" },
    { title: "weight", data: weighted, key: "topWeight", color: "#ffbb76", empty: "noWeight" },
    { title: "totalWeightSession", data: weighted.length ? points : [], key: "totalWeight", color: "#bca9ff", bar: true, empty: "weightNeeds" },
    { title: "setsSession", data: points, key: "totalSets", color: "#7ed8d2", bar: true },
    { title: "repsWeek", data: weekly, key: "totalReps", color: "#88e7a7", weekly: true },
    { title: "totalWeightWeek", data: weighted.length ? weekly : [], key: "totalWeight", color: "#f0a3c4", weekly: true, empty: "weightNeeds" },
    { title: "sessionsWeek", data: allWeeks, key: "sessions", color: "#e5d595", weekly: true, empty: "noSessions" },
  ];
}
