import { deepClone, normalizeWeight } from "./utils.js";

export function normalizeExercise(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    id: String(raw.id || ""),
    name: String(raw.name || ""),
    defaultSets: Math.max(1, Number(raw.defaultSets) || 1),
    defaultReps: Math.max(1, Number(raw.defaultReps) || 1),
    defaultWeight: normalizeWeight(raw.defaultWeight),
    archived: Boolean(raw.archived),
  };
}

export function normalizeData(raw) {
  const exercises = Array.isArray(raw?.exercises)
    ? raw.exercises.map(normalizeExercise).filter((e) => e && e.id && e.name)
    : [];
  const sessions = Array.isArray(raw?.sessions)
    ? raw.sessions
      .filter((s) => s && typeof s.date === "string")
      .map((s) => ({
        id: String(s.id || `s_${s.date}`),
        date: s.date,
        loggedExercises: Array.isArray(s.loggedExercises)
          ? s.loggedExercises
            .filter((le) => le && typeof le.exerciseId === "string")
            .map((le) => ({
              exerciseId: le.exerciseId,
              sets: Array.isArray(le.sets)
                ? le.sets.map((set) => ({
                  reps: Math.max(1, Math.trunc(Number(set?.reps) || 1)),
                  weight: normalizeWeight(set?.weight),
                }))
                : [],
            }))
          : [],
      }))
    : [];
  sessions.sort((a, b) => a.date.localeCompare(b.date));
  const groups = Array.isArray(raw?.groups) ? raw.groups.filter((group) => group
    && typeof group.id === "string" && typeof group.name === "string" && Array.isArray(group.exerciseIds))
    .map(({ id, name, exerciseIds }) => ({
      id, name, exerciseIds: [...new Set(exerciseIds.filter((exerciseId) => typeof exerciseId === "string"))],
    })) : [];
  return { exercises, sessions, groups };
}

export function getExercise(state, id) {
  return state.data.exercises.find((e) => e.id === id) || null;
}

export function activeExercises(state) {
  return state.data.exercises.filter((e) => !e.archived);
}

export function activeGroupExercises(group, exercises) {
  const byID = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  return group.exerciseIds.map((id) => byID.get(id)).filter((exercise) => exercise && !exercise.archived);
}

export function sortedSessions(state, descending = false) {
  const sessions = [...state.data.sessions].sort((a, b) => a.date.localeCompare(b.date));
  return descending ? sessions.reverse() : sessions;
}

export function getSession(state, date) {
  return state.data.sessions.find((s) => s.date === date) || null;
}

export function ensureSession(state, date) {
  let session = getSession(state, date);
  if (!session) {
    session = { id: `s_${date}`, date, loggedExercises: [] };
    state.data.sessions.push(session);
    state.data.sessions.sort((a, b) => a.date.localeCompare(b.date));
  }
  return session;
}

export function removeSessionFromState(state, date) {
  state.data.sessions = state.data.sessions.filter((s) => s.date !== date);
}

export function findLoggedExercise(session, exerciseId) {
  if (!session) return null;
  return session.loggedExercises.find((l) => l.exerciseId === exerciseId) || null;
}

export function validSets(sets) {
  return (sets || []).filter((set) => Number.isFinite(Number(set.reps)) && Number(set.reps) > 0);
}

export function setsForExercise(session, exerciseId) {
  if (!session) return [];
  if (exerciseId === "all") {
    return session.loggedExercises.flatMap((l) => validSets(l.sets));
  }
  const logged = findLoggedExercise(session, exerciseId);
  return logged ? validSets(logged.sets) : [];
}

export function sessionContainsExercise(session, exerciseId) {
  return (session.loggedExercises || []).some((l) => l.exerciseId === exerciseId && validSets(l.sets).length > 0);
}

export function statsFromSets(rawSets) {
  let totalReps = 0;
  let totalSets = 0;
  let totalWeight = 0; // sum of weight*reps (a.k.a. tonnage). Excludes bodyweight sets.
  let topWeight = null;
  let best = null;

  for (const set of rawSets) {
    const reps = Number(set.reps);
    if (!Number.isFinite(reps) || reps <= 0) continue;
    const weight = normalizeWeight(set.weight);
    totalSets++;
    totalReps += reps;
    if (weight !== null) {
      totalWeight += reps * weight;
      if (topWeight === null || weight > topWeight) topWeight = weight;
    }
    const load = reps * (weight !== null ? weight : 1);
    if (
      best === null ||
      load > best.load ||
      (load === best.load && (weight ?? 0) > (best.weight ?? 0)) ||
      (load === best.load && (weight ?? 0) === (best.weight ?? 0) && reps > best.reps)
    ) {
      best = { reps, weight, load };
    }
  }
  return { totalReps, totalSets, totalWeight, topWeight, best };
}

export function defaultSetsFor(exercise) {
  return Array.from({ length: Math.max(1, exercise.defaultSets || 3) }, () => ({
    reps: Math.max(1, exercise.defaultReps || 10),
    weight: exercise.defaultWeight ?? null,
  }));
}

export function lastLoggedBefore(state, exerciseId, date) {
  const sessions = sortedSessions(state).filter((s) => s.date < date && sessionContainsExercise(s, exerciseId));
  if (!sessions.length) return null;
  const session = sessions[sessions.length - 1];
  const logged = findLoggedExercise(session, exerciseId);
  return { date: session.date, sets: deepClone(validSets(logged.sets)) };
}

export function latestSessionBefore(state, exerciseId, date) {
  const sessions = sortedSessions(state).filter((s) => s.date < date && sessionContainsExercise(s, exerciseId));
  return sessions.length ? sessions[sessions.length - 1].date : null;
}

export function loggedPayloadForSession(state, date) {
  const session = getSession(state, date);
  return session && session.loggedExercises.length
    ? deepClone(session.loggedExercises.map((logged) => ({
      exerciseId: logged.exerciseId,
      sets: logged.sets.map((set) => ({ reps: set.reps, weight: set.weight })),
    })))
    : null;
}

export function replaceExerciseInState(state, updated) {
  const index = state.data.exercises.findIndex((e) => e.id === updated.id);
  if (index === -1) state.data.exercises.push(updated);
  else state.data.exercises[index] = updated;
}
