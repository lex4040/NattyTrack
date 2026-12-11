import { EXERCISES, getDayByIndex, getLocalDateISO } from '../data/program';
import type {
  ActiveWorkoutDraft,
  CompletedSession,
  LoggedExercise,
  LoggedSet,
  PRRecord,
  ProgramExerciseSlot,
  SessionSummaryData,
  WeightUnit,
} from '../types/workout';

const KG_TO_LB = 2.20462262185;

export function kgToDisplay(kg: number | null, unit: WeightUnit): string {
  if (kg === null || Number.isNaN(kg)) return '';
  if (unit === 'kg') {
    return String(Math.round(kg * 10) / 10);
  }
  const lb = Math.round(kg * KG_TO_LB * 2) / 2; // round to nearest 0.5 lb
  return String(lb);
}

export function displayToKg(rawValue: string, unit: WeightUnit): number | null {
  const trimmed = rawValue.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (Number.isNaN(parsed) || parsed < 0) return null;
  if (unit === 'kg') return Math.round(parsed * 100) / 100;
  return Math.round((parsed / KG_TO_LB) * 100) / 100;
}

export function formatWeight(kg: number, unit: WeightUnit): string {
  if (unit === 'kg') {
    const rounded = Math.round(kg * 10) / 10;
    return `${rounded} kg`;
  }
  const lb = Math.round(kg * KG_TO_LB * 2) / 2;
  return `${lb} lb`;
}

export function formatVolume(volumeKg: number, unit: WeightUnit): string {
  const val = unit === 'kg' ? Math.round(volumeKg) : Math.round(volumeKg * KG_TO_LB);
  return `${val.toLocaleString()} ${unit}`;
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${pad(mins)}:${pad(secs)}`;
  return `${mins}:${pad(secs)}`;
}

export function getEffectiveSetCount(baseSets: number, deloadActive: boolean): number {
  if (!deloadActive) return baseSets;
  return Math.max(1, Math.ceil(baseSets / 2));
}

export function getDeloadWeightKg(weightKg: number): number {
  const reduced = weightKg * 0.85;
  return Math.max(0, Math.round(reduced * 2) / 2); // nearest 0.5 kg
}

export function estimate1RM(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

/**
 * Returns the most recent logged sets for a given exerciseId from completed history.
 */
export function getLastSessionForExercise(
  history: CompletedSession[],
  exerciseId: string
): { session: CompletedSession; logged: LoggedExercise } | null {
  const sorted = [...history].sort((a, b) => b.completedAt - a.completedAt);
  for (const session of sorted) {
    const found = session.exercises.find(
      (ex) => ex.exerciseId === exerciseId && ex.sets.some((s) => s.completed)
    );
    if (found) return { session, logged: found };
  }
  return null;
}

/**
 * Double Progression detector:
 * Checks whether ALL completed working sets in the last non-deload session
 * reached or exceeded the top of the exercise's target rep range (repMax).
 */
export function checkDoubleProgression(
  history: CompletedSession[],
  exerciseId: string,
  repMax: number
): {
  ready: boolean;
  lastWeightKg: number | null;
  suggestedNextKg: number | null;
} {
  const sorted = [...history]
    .filter((s) => !s.deloadSession)
    .sort((a, b) => b.completedAt - a.completedAt);

  for (const session of sorted) {
    const logged = session.exercises.find(
      (ex) => ex.exerciseId === exerciseId && ex.sets.some((s) => s.completed)
    );
    if (!logged) continue;

    const completedSets = logged.sets.filter((s) => s.completed && s.reps !== null);
    if (completedSets.length === 0) return { ready: false, lastWeightKg: null, suggestedNextKg: null };

    const allHitTop = completedSets.every((s) => (s.reps ?? 0) >= repMax);
    const weights = completedSets
      .map((s) => s.weightKg)
      .filter((w): w is number => w !== null && w > 0);
    const maxWeight = weights.length > 0 ? Math.max(...weights) : null;

    if (!allHitTop) {
      return { ready: false, lastWeightKg: maxWeight, suggestedNextKg: null };
    }

    const suggested =
      maxWeight !== null
        ? Math.round((maxWeight * 1.035) * 2) / 2 // ~3.5% midpoint of 2.5–5%
        : null;
    const bumped =
      suggested !== null && maxWeight !== null && suggested <= maxWeight
        ? maxWeight + 1
        : suggested;

    return {
      ready: true,
      lastWeightKg: maxWeight,
      suggestedNextKg: bumped,
    };
  }

  return { ready: false, lastWeightKg: null, suggestedNextKg: null };
}

export function getDraftElapsedSeconds(
  draft: ActiveWorkoutDraft,
  now = Date.now()
): number {
  const base = typeof draft.accumulatedSeconds === 'number' ? draft.accumulatedSeconds : 0;
  if (draft.timerRunning && draft.lastResumedAt) {
    return base + Math.max(0, Math.floor((now - draft.lastResumedAt) / 1000));
  }
  return base;
}

export function buildInitialDraft(
  dayIndex: number,
  deloadActive: boolean,
  exerciseSwaps: Record<string, string>,
  history: CompletedSession[]
): ActiveWorkoutDraft {
  const day = getDayByIndex(dayIndex);
  const exercises: LoggedExercise[] = day.exercises.map((slot: ProgramExerciseSlot) => {
    const activeExerciseId = exerciseSwaps[slot.slotId] ?? slot.exerciseId;
    const setCount = getEffectiveSetCount(slot.sets, deloadActive);
    const prev = getLastSessionForExercise(history, activeExerciseId);

    const sets: LoggedSet[] = Array.from({ length: setCount }, (_, idx) => {
      const prevSet = prev?.logged.sets[idx] ?? prev?.logged.sets[prev.logged.sets.length - 1];
      let prefillWeight: number | null = prevSet?.weightKg ?? null;
      if (deloadActive && prefillWeight !== null && prefillWeight > 0) {
        prefillWeight = getDeloadWeightKg(prefillWeight);
      }
      return {
        setNumber: idx + 1,
        weightKg: prefillWeight,
        reps: null,
        rir: slot.rir,
        completed: false,
        isPartialSet: Boolean(slot.lengthenedPartials && idx === setCount - 1),
      };
    });

    return {
      slotId: slot.slotId,
      exerciseId: activeExerciseId,
      sets,
    };
  });

  return {
    dayIndex,
    startedAt: Date.now(),
    accumulatedSeconds: 0,
    timerRunning: false,
    lastResumedAt: null,
    deloadActive,
    exercises,
  };
}

export function finalizeWorkoutSession(
  draft: ActiveWorkoutDraft,
  history: CompletedSession[]
): SessionSummaryData {
  const day = getDayByIndex(draft.dayIndex);
  const completedAt = Date.now();
  const elapsed = getDraftElapsedSeconds(draft, completedAt);
  const durationSeconds = Math.max(30, elapsed);

  let totalVolumeKg = 0;
  let completedSets = 0;

  for (const ex of draft.exercises) {
    for (const s of ex.sets) {
      if (s.completed) {
        completedSets += 1;
        const w = s.weightKg ?? 0;
        const r = s.reps ?? 0;
        totalVolumeKg += w * r;
      }
    }
  }

  const session: CompletedSession = {
    id: `sess_${completedAt}_${Math.random().toString(36).slice(2, 7)}`,
    dayIndex: draft.dayIndex,
    dayTitle: day.title,
    dateISO: getLocalDateISO(new Date(completedAt)),
    startedAt: draft.startedAt,
    completedAt,
    durationSeconds,
    deloadSession: draft.deloadActive,
    totalVolumeKg: Math.round(totalVolumeKg * 10) / 10,
    completedSets,
    exercises: draft.exercises.map((ex) => ({
      ...ex,
      sets: ex.sets.map((s) => ({ ...s })),
    })),
  };

  // Detect PRs compared to prior history
  const newPRs: PRRecord[] = [];
  const progressionUnlocked: { exerciseId: string; exerciseName: string; repMax: number }[] = [];

  for (const ex of session.exercises) {
    const doneSets = ex.sets.filter((s) => s.completed && (s.reps ?? 0) > 0);
    if (doneSets.length === 0) continue;

    const exDef = EXERCISES[ex.exerciseId];
    const exName = exDef?.name ?? ex.exerciseId;

    // Historical bests for this exercise
    let prevMaxWeight = 0;
    let prevMaxE1RM = 0;
    let hasHistory = false;

    for (const past of history) {
      const pastEx = past.exercises.find((pe) => pe.exerciseId === ex.exerciseId);
      if (!pastEx) continue;
      for (const ps of pastEx.sets) {
        if (!ps.completed) continue;
        hasHistory = true;
        const w = ps.weightKg ?? 0;
        const r = ps.reps ?? 0;
        if (w > prevMaxWeight) prevMaxWeight = w;
        const e1 = estimate1RM(w, r);
        if (e1 > prevMaxE1RM) prevMaxE1RM = e1;
      }
    }

    const currMaxWeight = Math.max(...doneSets.map((s) => s.weightKg ?? 0));
    const currMaxE1RM = Math.max(...doneSets.map((s) => estimate1RM(s.weightKg ?? 0, s.reps ?? 0)));

    if (hasHistory && currMaxWeight > prevMaxWeight && currMaxWeight > 0) {
      newPRs.push({
        exerciseId: ex.exerciseId,
        exerciseName: exName,
        type: 'weight',
        newValueKg: currMaxWeight,
        previousValueKg: prevMaxWeight,
      });
    } else if (hasHistory && currMaxE1RM > prevMaxE1RM + 0.5 && currMaxE1RM > 0) {
      newPRs.push({
        exerciseId: ex.exerciseId,
        exerciseName: exName,
        type: 'e1rm',
        newValueKg: currMaxE1RM,
        previousValueKg: prevMaxE1RM,
      });
    }

    // Check if this session unlocked Double Progression for next time
    if (!session.deloadSession) {
      const slot = day.exercises.find((sl) => sl.slotId === ex.slotId);
      if (slot && doneSets.every((s) => (s.reps ?? 0) >= slot.repMax)) {
        progressionUnlocked.push({
          exerciseId: ex.exerciseId,
          exerciseName: exName,
          repMax: slot.repMax,
        });
      }
    }
  }

  return { session, newPRs, progressionUnlocked };
}

export interface ExerciseProgressPoint {
  dateISO: string;
  label: string;
  topWeightKg: number;
  est1RMKg: number;
  totalVolumeKg: number;
  bestReps: number;
}

export function getExerciseProgressionSeries(
  history: CompletedSession[],
  exerciseId: string
): ExerciseProgressPoint[] {
  const sorted = [...history].sort((a, b) => a.completedAt - b.completedAt);
  const points: ExerciseProgressPoint[] = [];

  for (const session of sorted) {
    const ex = session.exercises.find((e) => e.exerciseId === exerciseId);
    if (!ex) continue;
    const completed = ex.sets.filter((s) => s.completed && (s.reps ?? 0) > 0);
    if (completed.length === 0) continue;

    const topWeightKg = Math.max(...completed.map((s) => s.weightKg ?? 0));
    const est1RMKg = Math.max(...completed.map((s) => estimate1RM(s.weightKg ?? 0, s.reps ?? 0)));
    const totalVolumeKg = completed.reduce(
      (sum, s) => sum + (s.weightKg ?? 0) * (s.reps ?? 0),
      0
    );
    const bestReps = Math.max(...completed.map((s) => s.reps ?? 0));

    const [, m, d] = session.dateISO.split('-');
    points.push({
      dateISO: session.dateISO,
      label: `${Number(m)}/${Number(d)}`,
      topWeightKg,
      est1RMKg,
      totalVolumeKg: Math.round(totalVolumeKg),
      bestReps,
    });
  }

  return points;
}
