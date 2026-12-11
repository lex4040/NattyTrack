import {
  BarChart3,
  CalendarDays,
  Dumbbell,
  Footprints,
  Settings,
  Share,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActiveWorkoutView } from './components/ActiveWorkoutView';
import { ExerciseFormModal } from './components/ExerciseFormModal';
import { HistoryProgressView } from './components/HistoryProgressView';
import { PlateCalculatorModal } from './components/PlateCalculatorModal';
import { RecoveryView } from './components/RecoveryView';
import { RestTimerBar, type RestTimerState } from './components/RestTimerBar';
import { SettingsModal } from './components/SettingsModal';
import { WeeklyDashboard } from './components/WeeklyDashboard';
import { WorkoutSummaryModal } from './components/WorkoutSummaryModal';
import { getDayByIndex, getLocalDateISO, getTodayDayIndex } from './data/program';
import type {
  ActiveWorkoutDraft,
  AppSettings,
  NattyTrackState,
  ProgramExerciseSlot,
  RecoveryDayLog,
  SessionSummaryData,
} from './types/workout';
import { playRestTimerChime, playSetCompleteTick, unlockAudio } from './utils/audio';
import {
  buildInitialDraft,
  finalizeWorkoutSession,
  getDeloadWeightKg,
  getDraftElapsedSeconds,
  getEffectiveSetCount,
  getLastSessionForExercise,
} from './utils/progression';
import {
  buildDemoHistory,
  exportStateAsJson,
  getDefaultState,
  loadState,
  parseImportedState,
  saveState,
} from './utils/storage';

type TabKey = 'dashboard' | 'workout' | 'recovery' | 'history';

const INITIAL_TIMER: RestTimerState = {
  active: false,
  running: false,
  finished: false,
  remainingSeconds: 0,
  totalSeconds: 0,
  endsAt: null,
  exerciseName: '',
};

const IOS_INSTALL_DISMISS_KEY = 'nattytrack_ios_install_dismissed';

function shouldShowIosInstallTip(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const isStandalone =
    Boolean(nav.standalone) || window.matchMedia('(display-mode: standalone)').matches;
  const isIos = /iPhone|iPad|iPod/i.test(nav.userAgent);
  const dismissed = localStorage.getItem(IOS_INSTALL_DISMISS_KEY) === '1';
  return isIos && !isStandalone && !dismissed;
}

export function App() {
  const [state, setState] = useState<NattyTrackState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabKey>('dashboard');
  const [showIosBanner, setShowIosBanner] = useState<boolean>(() => shouldShowIosInstallTip());
  const [selectedWorkoutDay, setSelectedWorkoutDay] = useState<number>(() => {
    const today = getTodayDayIndex();
    return today === 3 || today === 7 ? 1 : today;
  });
  const [selectedRecoveryDay, setSelectedRecoveryDay] = useState<number>(() => {
    const today = getTodayDayIndex();
    return today === 7 ? 7 : 3;
  });

  const [formModal, setFormModal] = useState<{
    slot: ProgramExerciseSlot;
    activeExerciseId: string;
  } | null>(null);
  const [summaryModal, setSummaryModal] = useState<SessionSummaryData | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [plateCalcOpen, setPlateCalcOpen] = useState(false);

  // Rest timer state (wall-clock based so iPhone 13 screen-lock never drifts)
  const [restTimer, setRestTimer] = useState<RestTimerState>(INITIAL_TIMER);
  const soundEnabledRef = useRef(state.settings.soundEnabled);
  soundEnabledRef.current = state.settings.soundEnabled;

  // Prime iPhone 13 audio on the user's very first touch anywhere in the app
  useEffect(() => {
    const prime = () => {
      unlockAudio();
    };
    window.addEventListener('pointerdown', prime, { once: true, passive: true });
    window.addEventListener('touchstart', prime, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', prime);
      window.removeEventListener('touchstart', prime);
    };
  }, []);

  // Persist every state change to localStorage
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Keep iPhone 13 screen awake during active running workouts or active rest timers
  const currentDraftForWake = state.activeDrafts[selectedWorkoutDay];
  const wakeNeeded =
    (activeTab === 'workout' && Boolean(currentDraftForWake?.timerRunning)) ||
    (restTimer.active && restTimer.running);

  useEffect(() => {
    if (!wakeNeeded) return;

    const wakeLockApi = (
      navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
      }
    ).wakeLock;
    if (!wakeLockApi) return;

    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    const acquire = () => {
      wakeLockApi
        .request('screen')
        .then((s) => {
          if (cancelled) {
            s.release().catch(() => {});
          } else {
            sentinel = s;
          }
        })
        .catch(() => {});
    };

    acquire();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') acquire();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      sentinel?.release().catch(() => {});
    };
  }, [wakeNeeded]);

  // Wall-clock Rest Timer tick + visibility sync so iOS never misses 0:00
  useEffect(() => {
    if (!restTimer.active || !restTimer.running || restTimer.finished || !restTimer.endsAt) {
      return;
    }

    const syncClock = () => {
      setRestTimer((prev) => {
        if (!prev.active || !prev.running || prev.finished || !prev.endsAt) return prev;
        const left = Math.ceil((prev.endsAt - Date.now()) / 1000);
        if (left <= 0) {
          if (soundEnabledRef.current) {
            playRestTimerChime();
          }
          return {
            ...prev,
            remainingSeconds: 0,
            running: false,
            finished: true,
            endsAt: null,
          };
        }
        if (left === prev.remainingSeconds) return prev;
        return {
          ...prev,
          remainingSeconds: left,
        };
      });
    };

    syncClock();
    const id = window.setInterval(syncClock, 250);
    const onVis = () => {
      if (document.visibilityState === 'visible') syncClock();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [restTimer.active, restTimer.running, restTimer.finished, restTimer.endsAt]);

  const startRestTimer = useCallback((seconds: number, exerciseName: string) => {
    unlockAudio();
    const safeSec = Math.max(5, seconds);
    setRestTimer({
      active: true,
      running: true,
      finished: false,
      remainingSeconds: safeSec,
      totalSeconds: safeSec,
      endsAt: Date.now() + safeSec * 1000,
      exerciseName,
    });
  }, []);

  const ensureDraftForDay = useCallback(
    (dayIndex: number, prevState: NattyTrackState): ActiveWorkoutDraft => {
      const existing = prevState.activeDrafts[dayIndex];
      if (existing) return existing;
      return buildInitialDraft(
        dayIndex,
        prevState.settings.deloadWeek,
        prevState.exerciseSwaps,
        prevState.history
      );
    },
    []
  );

  const handleSelectDay = (dayIndex: number) => {
    unlockAudio();
    const day = getDayByIndex(dayIndex);
    if (day.type === 'rest') {
      setSelectedRecoveryDay(dayIndex);
      setActiveTab('recovery');
      return;
    }

    setSelectedWorkoutDay(dayIndex);
    setState((prev) => {
      if (prev.activeDrafts[dayIndex]) return prev;
      const draft = buildInitialDraft(
        dayIndex,
        prev.settings.deloadWeek,
        prev.exerciseSwaps,
        prev.history
      );
      return {
        ...prev,
        activeDrafts: { ...prev.activeDrafts, [dayIndex]: draft },
      };
    });
    setActiveTab('workout');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleWorkoutTimer = () => {
    unlockAudio();
    const now = Date.now();
    setState((prev) => {
      const draft = ensureDraftForDay(selectedWorkoutDay, prev);
      const nextDraft: ActiveWorkoutDraft = draft.timerRunning
        ? {
            ...draft,
            accumulatedSeconds: getDraftElapsedSeconds(draft, now),
            timerRunning: false,
            lastResumedAt: null,
          }
        : {
            ...draft,
            timerRunning: true,
            lastResumedAt: now,
          };
      return {
        ...prev,
        activeDrafts: {
          ...prev.activeDrafts,
          [selectedWorkoutDay]: nextDraft,
        },
      };
    });
  };

  const handleResetWorkoutTimer = () => {
    setState((prev) => {
      const draft = ensureDraftForDay(selectedWorkoutDay, prev);
      return {
        ...prev,
        activeDrafts: {
          ...prev.activeDrafts,
          [selectedWorkoutDay]: {
            ...draft,
            accumulatedSeconds: 0,
            timerRunning: false,
            lastResumedAt: null,
          },
        },
      };
    });
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => {
      const nextSettings = { ...prev.settings, ...patch };
      let nextDrafts = prev.activeDrafts;

      if (typeof patch.deloadWeek === 'boolean' && patch.deloadWeek !== prev.settings.deloadWeek) {
        const updatedDrafts: Record<number, ActiveWorkoutDraft> = {};
        for (const [key, draft] of Object.entries(prev.activeDrafts)) {
          const dayIdx = Number(key);
          const hasCompleted = draft.exercises.some((ex) => ex.sets.some((s) => s.completed));
          if (!hasCompleted) {
            updatedDrafts[dayIdx] = buildInitialDraft(
              dayIdx,
              patch.deloadWeek,
              prev.exerciseSwaps,
              prev.history
            );
          } else {
            updatedDrafts[dayIdx] = { ...draft, deloadActive: patch.deloadWeek };
          }
        }
        nextDrafts = updatedDrafts;
      }

      return {
        ...prev,
        settings: nextSettings,
        activeDrafts: nextDrafts,
      };
    });
  };

  const handleUpdateSet = (
    slotId: string,
    setIndex: number,
    patch: Partial<{ weightKg: number | null; reps: number | null; rir: string; completed: boolean }>
  ) => {
    setState((prev) => {
      const draft = ensureDraftForDay(selectedWorkoutDay, prev);
      const nextExercises = draft.exercises.map((ex) => {
        if (ex.slotId !== slotId) return ex;
        const nextSets = ex.sets.map((s, idx) =>
          idx === setIndex ? { ...s, ...patch } : s
        );
        return { ...ex, sets: nextSets };
      });
      return {
        ...prev,
        activeDrafts: {
          ...prev.activeDrafts,
          [selectedWorkoutDay]: { ...draft, exercises: nextExercises },
        },
      };
    });
  };

  const handleFillWeightDown = (slotId: string) => {
    setState((prev) => {
      const draft = ensureDraftForDay(selectedWorkoutDay, prev);
      const nextExercises = draft.exercises.map((ex) => {
        if (ex.slotId !== slotId || ex.sets.length < 2) return ex;
        const firstWeight = ex.sets[0].weightKg;
        if (firstWeight === null) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s, idx) =>
            idx === 0 || s.completed ? s : { ...s, weightKg: firstWeight }
          ),
        };
      });
      return {
        ...prev,
        activeDrafts: {
          ...prev.activeDrafts,
          [selectedWorkoutDay]: { ...draft, exercises: nextExercises },
        },
      };
    });
  };

  const handleToggleCompleteSet = (
    slotId: string,
    setIndex: number,
    restSeconds: number,
    exerciseName: string
  ) => {
    unlockAudio();
    const day = getDayByIndex(selectedWorkoutDay);
    const slot = day.exercises.find((sl) => sl.slotId === slotId);

    const existingDraft = state.activeDrafts[selectedWorkoutDay];
    const existingSet = existingDraft?.exercises
      .find((ex) => ex.slotId === slotId)
      ?.sets[setIndex];
    const willComplete = !(existingSet?.completed ?? false);
    const now = Date.now();

    setState((prev) => {
      const draft = ensureDraftForDay(selectedWorkoutDay, prev);
      const nextExercises = draft.exercises.map((ex) => {
        if (ex.slotId !== slotId) return ex;
        const nextSets = ex.sets.map((s, idx) => {
          if (idx !== setIndex) return s;
          const filledReps =
            willComplete && s.reps === null && slot ? slot.repMin : s.reps;
          return { ...s, completed: willComplete, reps: filledReps };
        });
        return { ...ex, sets: nextSets };
      });

      // Auto-start workout timer when user checks off their first set (if still at 0:00 and stopped)
      const shouldAutoStartClock =
        willComplete && !draft.timerRunning && draft.accumulatedSeconds === 0;

      return {
        ...prev,
        activeDrafts: {
          ...prev.activeDrafts,
          [selectedWorkoutDay]: {
            ...draft,
            timerRunning: shouldAutoStartClock ? true : draft.timerRunning,
            lastResumedAt: shouldAutoStartClock ? now : draft.lastResumedAt,
            exercises: nextExercises,
          },
        },
      };
    });

    if (willComplete) {
      if (state.settings.soundEnabled) {
        playSetCompleteTick();
      }
      startRestTimer(restSeconds, exerciseName);
    }
  };

  const handleAddSet = (slotId: string, defaultRir: string) => {
    setState((prev) => {
      const draft = ensureDraftForDay(selectedWorkoutDay, prev);
      const nextExercises = draft.exercises.map((ex) => {
        if (ex.slotId !== slotId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              setNumber: ex.sets.length + 1,
              weightKg: last?.weightKg ?? null,
              reps: null,
              rir: defaultRir,
              completed: false,
            },
          ],
        };
      });
      return {
        ...prev,
        activeDrafts: {
          ...prev.activeDrafts,
          [selectedWorkoutDay]: { ...draft, exercises: nextExercises },
        },
      };
    });
  };

  const handleRemoveLastSet = (slotId: string) => {
    setState((prev) => {
      const draft = ensureDraftForDay(selectedWorkoutDay, prev);
      const nextExercises = draft.exercises.map((ex) => {
        if (ex.slotId !== slotId || ex.sets.length <= 1) return ex;
        return { ...ex, sets: ex.sets.slice(0, -1) };
      });
      return {
        ...prev,
        activeDrafts: {
          ...prev.activeDrafts,
          [selectedWorkoutDay]: { ...draft, exercises: nextExercises },
        },
      };
    });
  };

  const handleUpdateExerciseNote = (exerciseId: string, note: string) => {
    setState((prev) => ({
      ...prev,
      exerciseNotes: {
        ...prev.exerciseNotes,
        [exerciseId]: note,
      },
    }));
  };

  const handleSwapExercise = (slotId: string, nextExerciseId: string) => {
    setState((prev) => {
      const nextSwaps = { ...prev.exerciseSwaps, [slotId]: nextExerciseId };
      const draft = prev.activeDrafts[selectedWorkoutDay];
      let nextDrafts = prev.activeDrafts;

      if (draft) {
        const day = getDayByIndex(selectedWorkoutDay);
        const slot = day.exercises.find((sl) => sl.slotId === slotId);
        const prevHistory = getLastSessionForExercise(prev.history, nextExerciseId);

        const nextExercises = draft.exercises.map((ex) => {
          if (ex.slotId !== slotId) return ex;
          const setCount = slot
            ? getEffectiveSetCount(slot.sets, draft.deloadActive)
            : ex.sets.length;
          const nextSets = Array.from({ length: setCount }, (_, idx) => {
            const existing = ex.sets[idx];
            if (existing?.completed) return existing;
            const histSet =
              prevHistory?.logged.sets[idx] ??
              prevHistory?.logged.sets[prevHistory.logged.sets.length - 1];
            let weightKg = histSet?.weightKg ?? null;
            if (draft.deloadActive && weightKg !== null && weightKg > 0) {
              weightKg = getDeloadWeightKg(weightKg);
            }
            return {
              setNumber: idx + 1,
              weightKg,
              reps: null,
              rir: slot?.rir ?? existing?.rir ?? '1',
              completed: false,
            };
          });
          return {
            ...ex,
            exerciseId: nextExerciseId,
            sets: nextSets,
          };
        });

        nextDrafts = {
          ...prev.activeDrafts,
          [selectedWorkoutDay]: { ...draft, exercises: nextExercises },
        };
      }

      return {
        ...prev,
        exerciseSwaps: nextSwaps,
        activeDrafts: nextDrafts,
      };
    });

    setFormModal((curr) => (curr ? { ...curr, activeExerciseId: nextExerciseId } : null));
  };

  const handleFinishWorkout = () => {
    const draft = state.activeDrafts[selectedWorkoutDay];
    if (!draft) return;

    const summary = finalizeWorkoutSession(draft, state.history);
    setState((prev) => {
      const nextDrafts = { ...prev.activeDrafts };
      delete nextDrafts[selectedWorkoutDay];
      return {
        ...prev,
        history: [summary.session, ...prev.history],
        activeDrafts: nextDrafts,
      };
    });
    setRestTimer(INITIAL_TIMER);
    setSummaryModal(summary);
  };

  const handleResetDraft = () => {
    setState((prev) => {
      const nextDrafts = { ...prev.activeDrafts };
      delete nextDrafts[selectedWorkoutDay];
      return { ...prev, activeDrafts: nextDrafts };
    });
    setRestTimer(INITIAL_TIMER);
    setActiveTab('dashboard');
  };

  const handleDeleteSession = (sessionId: string) => {
    setState((prev) => ({
      ...prev,
      history: prev.history.filter((s) => s.id !== sessionId),
    }));
  };

  // Current recovery log for today + selected recovery day
  const todayISO = getLocalDateISO();
  const recoveryKey = `${todayISO}_day${selectedRecoveryDay}`;
  const currentRecoveryLog: RecoveryDayLog = state.recoveryLogs[recoveryKey] ?? {
    dateISO: todayISO,
    dayIndex: selectedRecoveryDay,
    stepsCount: 0,
    stepsDone: false,
    completedMobilityIds: [],
  };

  const handleUpdateRecoveryLog = (nextLog: RecoveryDayLog) => {
    setState((prev) => ({
      ...prev,
      recoveryLogs: {
        ...prev.recoveryLogs,
        [recoveryKey]: nextLog,
      },
    }));
  };

  const activeDraft: ActiveWorkoutDraft =
    state.activeDrafts[selectedWorkoutDay] ??
    buildInitialDraft(
      selectedWorkoutDay,
      state.settings.deloadWeek,
      state.exerciseSwaps,
      state.history
    );

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Main Top Brand Header (iPhone 13 notch safe-area aware) */}
      {activeTab !== 'workout' && (
        <header className="sticky top-0 z-30 bg-[#0B0E12]/90 backdrop-blur-md border-b border-slate-800/70 safe-pt">
          <div className="max-w-2xl mx-auto px-4 h-15 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <img
                src="./apple-touch-icon.png"
                alt="NattyTrack app icon"
                width={34}
                height={34}
                className="w-8.5 h-8.5 rounded-xl border border-slate-700/70 shadow-sm"
              />
              <div className="text-left">
                <span className="block text-base font-extrabold tracking-tight text-white leading-none">
                  Natty<span className="text-emerald-400">Track</span>
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-widest text-slate-500 mt-0.5">
                  5-Day Hypertrophy
                </span>
              </div>
            </button>

            <div className="flex items-center gap-2">
              {state.settings.deloadWeek && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
                  <ShieldCheck className="w-3 h-3" />
                  Deload
                </span>
              )}

              <button
                id="header-unit-toggle"
                type="button"
                onClick={() =>
                  handleUpdateSettings({
                    unit: state.settings.unit === 'kg' ? 'lb' : 'kg',
                  })
                }
                className="min-h-[36px] px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-extrabold font-mono-num uppercase text-cyan-300 cursor-pointer"
                title="Switch weight unit"
              >
                {state.settings.unit}
              </button>

              <button
                id="open-settings-btn"
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="w-9 h-9 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 flex items-center justify-center cursor-pointer"
                aria-label="Open settings and backup"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* iPhone Safari Install Banner (hidden once launched as a standalone iPhone 13 Home Screen app) */}
      {showIosBanner && activeTab !== 'workout' && (
        <aside
          id="ios-install-banner"
          aria-label="Install on iPhone 13"
          className="max-w-2xl w-full mx-auto px-4 pt-3"
        >
          <div className="rounded-xl bg-cyan-500/10 border border-cyan-500/25 px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs text-slate-200">
            <div className="flex items-center gap-2 min-w-0">
              <Share className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="leading-snug">
                Install as an offline iPhone app: tap <strong className="text-white">Share</strong> →{' '}
                <strong className="text-white">Add to Home Screen</strong>.
              </span>
            </div>
            <button
              id="dismiss-install-btn"
              type="button"
              onClick={() => {
                localStorage.setItem(IOS_INSTALL_DISMISS_KEY, '1');
                setShowIosBanner(false);
              }}
              className="w-7 h-7 rounded-lg bg-slate-800/80 text-slate-400 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Dismiss install tip"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      )}

      {/* Main Content Container */}
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 pt-4 pb-24">
        {activeTab === 'dashboard' && (
          <WeeklyDashboard
            history={state.history}
            activeDrafts={state.activeDrafts}
            recoveryLogs={state.recoveryLogs}
            deloadWeek={state.settings.deloadWeek}
            unit={state.settings.unit}
            onToggleDeload={() =>
              handleUpdateSettings({ deloadWeek: !state.settings.deloadWeek })
            }
            onSelectDay={handleSelectDay}
            onDeleteSession={handleDeleteSession}
          />
        )}

        {activeTab === 'workout' && (
          <ActiveWorkoutView
            dayIndex={selectedWorkoutDay}
            draft={activeDraft}
            history={state.history}
            exerciseNotes={state.exerciseNotes}
            unit={state.settings.unit}
            deloadWeek={state.settings.deloadWeek}
            onBack={() => setActiveTab('dashboard')}
            onSwitchDay={handleSelectDay}
            onToggleUnit={() =>
              handleUpdateSettings({
                unit: state.settings.unit === 'kg' ? 'lb' : 'kg',
              })
            }
            onToggleWorkoutTimer={handleToggleWorkoutTimer}
            onResetWorkoutTimer={handleResetWorkoutTimer}
            onUpdateSet={handleUpdateSet}
            onFillWeightDown={handleFillWeightDown}
            onToggleCompleteSet={handleToggleCompleteSet}
            onAddSet={handleAddSet}
            onRemoveLastSet={handleRemoveLastSet}
            onUpdateExerciseNote={handleUpdateExerciseNote}
            onOpenFormModal={(slot, activeExerciseId) =>
              setFormModal({ slot, activeExerciseId })
            }
            onOpenPlateCalc={() => setPlateCalcOpen(true)}
            onStartManualRest={startRestTimer}
            onFinishWorkout={handleFinishWorkout}
            onResetDraft={handleResetDraft}
          />
        )}

        {activeTab === 'recovery' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {[
                { idx: 3, label: 'Day 3 · Wed Active Recovery' },
                { idx: 7, label: 'Day 7 · Sun Full Rest' },
              ].map((item) => (
                <button
                  key={item.idx}
                  id={`recovery-day-tab-${item.idx}`}
                  type="button"
                  onClick={() => setSelectedRecoveryDay(item.idx)}
                  className={`min-h-[42px] px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    selectedRecoveryDay === item.idx
                      ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                      : 'surface-card text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <RecoveryView
              dayIndex={selectedRecoveryDay}
              log={currentRecoveryLog}
              settings={state.settings}
              onBack={() => setActiveTab('dashboard')}
              onUpdateLog={handleUpdateRecoveryLog}
              onUpdateSettings={handleUpdateSettings}
            />
          </div>
        )}

        {activeTab === 'history' && (
          <HistoryProgressView
            history={state.history}
            unit={state.settings.unit}
            onDeleteSession={handleDeleteSession}
            onLoadDemoHistory={() =>
              setState((prev) => ({
                ...prev,
                history: [...buildDemoHistory(), ...prev.history],
              }))
            }
          />
        )}
      </main>

      {/* Auto-Starting Sticky Rest Timer */}
      <RestTimerBar
        timer={restTimer}
        soundEnabled={state.settings.soundEnabled}
        onAdjust={(delta) =>
          setRestTimer((prev) => {
            const currentLeft =
              prev.running && prev.endsAt
                ? Math.max(0, Math.ceil((prev.endsAt - Date.now()) / 1000))
                : prev.remainingSeconds;
            const nextRem = Math.max(0, currentLeft + delta);
            const nextTotal = Math.max(prev.totalSeconds, nextRem);
            if (nextRem === 0) {
              if (soundEnabledRef.current) {
                playRestTimerChime();
              }
              return {
                ...prev,
                remainingSeconds: 0,
                totalSeconds: nextTotal,
                finished: true,
                running: false,
                endsAt: null,
              };
            }
            return {
              ...prev,
              remainingSeconds: nextRem,
              totalSeconds: nextTotal,
              finished: false,
              endsAt: prev.running ? Date.now() + nextRem * 1000 : null,
            };
          })
        }
        onTogglePause={() =>
          setRestTimer((prev) => {
            if (prev.running) {
              const left = prev.endsAt
                ? Math.max(0, Math.ceil((prev.endsAt - Date.now()) / 1000))
                : prev.remainingSeconds;
              return {
                ...prev,
                running: false,
                remainingSeconds: left,
                endsAt: null,
              };
            }
            return {
              ...prev,
              running: true,
              finished: false,
              endsAt: Date.now() + prev.remainingSeconds * 1000,
            };
          })
        }
        onSkip={() => setRestTimer(INITIAL_TIMER)}
        onToggleSound={() =>
          handleUpdateSettings({ soundEnabled: !state.settings.soundEnabled })
        }
      />

      {/* Mobile-First Bottom Navigation */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 left-0 right-0 z-30 bg-[#0D1117]/95 backdrop-blur-md border-t border-slate-800/80 safe-pb"
      >
        <div className="max-w-2xl mx-auto px-2 pt-1.5 grid grid-cols-4 gap-1">
          {(
            [
              { id: 'dashboard', label: 'Split', icon: CalendarDays },
              { id: 'workout', label: 'Workout', icon: Dumbbell },
              { id: 'recovery', label: 'Recovery', icon: Footprints },
              { id: 'history', label: 'Progress', icon: BarChart3 },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`nav-tab-${item.id}`}
                type="button"
                onClick={() => {
                  if (item.id === 'workout') {
                    handleSelectDay(selectedWorkoutDay);
                  } else {
                    setActiveTab(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                className={`min-h-[50px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-emerald-400 bg-emerald-500/10'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-bold">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      {formModal && (
        <ExerciseFormModal
          slot={formModal.slot}
          activeExerciseId={formModal.activeExerciseId}
          onClose={() => setFormModal(null)}
          onSwapExercise={handleSwapExercise}
        />
      )}

      {plateCalcOpen && (
        <PlateCalculatorModal
          unit={state.settings.unit}
          onClose={() => setPlateCalcOpen(false)}
        />
      )}

      {summaryModal && (
        <WorkoutSummaryModal
          summary={summaryModal}
          unit={state.settings.unit}
          onClose={() => {
            setSummaryModal(null);
            setActiveTab('dashboard');
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={state.settings}
          historyCount={state.history.length}
          onClose={() => setSettingsOpen(false)}
          onUpdateSettings={handleUpdateSettings}
          onExportJson={() => exportStateAsJson(state)}
          onImportJson={(jsonText) => {
            const imported = parseImportedState(jsonText);
            setState(imported);
          }}
          onLoadDemoHistory={() =>
            setState((prev) => ({
              ...prev,
              history: [...buildDemoHistory(), ...prev.history],
            }))
          }
          onResetAllData={() => {
            setState(getDefaultState());
            setRestTimer(INITIAL_TIMER);
          }}
        />
      )}
    </div>
  );
}

export default App;
