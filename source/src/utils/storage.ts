import { getDayByIndex, getLocalDateISO } from '../data/program';
import type { CompletedSession, NattyTrackState } from '../types/workout';

const STORAGE_KEY = 'nattytrack_state_v1';

export function getDefaultState(): NattyTrackState {
  return {
    version: 1,
    settings: {
      unit: 'kg',
      deloadWeek: false,
      soundEnabled: true,
      bodyweightKg: 78,
      proteinMultiplier: 1.9,
      mealsPerDay: 4,
    },
    exerciseSwaps: {},
    exerciseNotes: {},
    history: [],
    activeDrafts: {},
    recoveryLogs: {},
  };
}

function normalizeDrafts(
  raw: NattyTrackState['activeDrafts'] | undefined
): NattyTrackState['activeDrafts'] {
  if (!raw || typeof raw !== 'object') return {};
  const result: NattyTrackState['activeDrafts'] = {};
  for (const [k, d] of Object.entries(raw)) {
    if (!d || typeof d !== 'object') continue;
    const dayIdx = Number(k);
    result[dayIdx] = {
      ...d,
      accumulatedSeconds: typeof d.accumulatedSeconds === 'number' ? d.accumulatedSeconds : 0,
      timerRunning: typeof d.timerRunning === 'boolean' ? d.timerRunning : false,
      lastResumedAt: typeof d.lastResumedAt === 'number' ? d.lastResumedAt : null,
    };
  }
  return result;
}

export function loadState(): NattyTrackState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw) as Partial<NattyTrackState>;
    const defaults = getDefaultState();
    return {
      version: 1,
      settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
      exerciseSwaps: parsed.exerciseSwaps ?? {},
      exerciseNotes: parsed.exerciseNotes ?? {},
      history: Array.isArray(parsed.history) ? parsed.history : [],
      activeDrafts: normalizeDrafts(parsed.activeDrafts),
      recoveryLogs: parsed.recoveryLogs ?? {},
    };
  } catch {
    return getDefaultState();
  }
}

export function saveState(state: NattyTrackState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function exportStateAsJson(state: NattyTrackState): void {
  const payload = JSON.stringify(state, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nattytrack-backup-${getLocalDateISO()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedState(jsonText: string): NattyTrackState {
  const parsed = JSON.parse(jsonText) as Partial<NattyTrackState>;
  if (!parsed || typeof parsed !== 'object' || !parsed.settings) {
    throw new Error('Invalid NattyTrack backup file format.');
  }
  const defaults = getDefaultState();
  return {
    version: 1,
    settings: { ...defaults.settings, ...parsed.settings },
    exerciseSwaps: parsed.exerciseSwaps ?? {},
    exerciseNotes: parsed.exerciseNotes ?? {},
    history: Array.isArray(parsed.history) ? parsed.history : [],
    activeDrafts: normalizeDrafts(parsed.activeDrafts),
    recoveryLogs: parsed.recoveryLogs ?? {},
  };
}

/**
 * Generates 3 weeks of realistic progressive hypertrophy history so users
 * can optionally preview strength charts and Double Progression alerts immediately.
 */
export function buildDemoHistory(): CompletedSession[] {
  const now = new Date();
  now.setHours(18, 0, 0, 0);

  const sampleWeights: Record<string, number> = {
    'flat-db-bench-press': 26,
    'barbell-bent-over-row': 62.5,
    'feet-elevated-deficit-push-ups': 0,
    'single-arm-db-row': 28,
    'side-lying-lateral-raise': 7.5,
    'db-skull-crushers': 12.5,
    'barbell-curl': 32.5,
    'floor-slider-leg-curl': 0,
    'bulgarian-split-squat': 20,
    'barbell-rdl': 82.5,
    'heel-elevated-goblet-squat': 24,
    'single-leg-standing-calf-raise': 16,
    'lying-bench-leg-raise': 0,
    'seated-db-shoulder-press': 20,
    'flat-db-chest-flye': 14,
    'standing-lateral-raise': 10,
    'overhead-triceps-extension': 14,
    'close-grip-diamond-push-ups': 0,
    'wide-grip-barbell-row': 55,
    'dumbbell-pullover': 22,
    'bent-over-rear-delt-flye': 8,
    'db-concentration-curl': 12.5,
    'db-hammer-curl': 14,
    'barbell-hip-thrust': 95,
    'db-reverse-lunges': 20,
    'single-leg-db-rdl': 18,
    'kettlebell-swings': 16,
    'weighted-crunch': 12,
  };

  const sessions: CompletedSession[] = [];
  const trainingDays = [1, 2, 4, 5, 6];

  // Generate 3 prior weeks (21 days ago -> 4 days ago)
  for (let weekOffset = 3; weekOffset >= 1; weekOffset--) {
    for (const dayIdx of trainingDays) {
      const day = getDayByIndex(dayIdx);
      const daysAgo = weekOffset * 7 + (7 - dayIdx);
      const date = new Date(now);
      date.setDate(now.getDate() - daysAgo);
      const completedAt = date.getTime();
      const durationSeconds = (day.estimatedMinutes ?? 50) * 60 + ((dayIdx * 73) % 240);

      let totalVolumeKg = 0;
      let completedSets = 0;

      const exercises = day.exercises.map((slot, slotIdx) => {
        const baseW = sampleWeights[slot.exerciseId] ?? 15;
        // Progressive load across weeks; last week hits top of rep range on first exercise!
        const weightKg =
          baseW === 0
            ? 0
            : Math.round((baseW + (3 - weekOffset) * (baseW >= 50 ? 2.5 : 1)) * 2) / 2;

        const sets = Array.from({ length: slot.sets }, (_, setIdx) => {
          // Make first exercise + side-lying lateral raise hit repMax on latest week to showcase Double Progression badge
          const hitTop = weekOffset === 1 && (slotIdx === 0 || slotIdx === 4);
          const reps = hitTop
            ? slot.repMax
            : Math.min(slot.repMax, slot.repMin + (3 - weekOffset) + (setIdx === 0 ? 1 : 0));
          totalVolumeKg += weightKg * reps;
          completedSets += 1;
          return {
            setNumber: setIdx + 1,
            weightKg,
            reps,
            rir: slot.rir,
            completed: true,
            isPartialSet: Boolean(slot.lengthenedPartials && setIdx === slot.sets - 1),
          };
        });

        return {
          slotId: slot.slotId,
          exerciseId: slot.exerciseId,
          sets,
        };
      });

      sessions.push({
        id: `demo_${weekOffset}_${dayIdx}`,
        dayIndex: dayIdx,
        dayTitle: day.title,
        dateISO: getLocalDateISO(date),
        startedAt: completedAt - durationSeconds * 1000,
        completedAt,
        durationSeconds,
        deloadSession: false,
        totalVolumeKg: Math.round(totalVolumeKg),
        completedSets,
        exercises,
      });
    }
  }

  return sessions;
}
