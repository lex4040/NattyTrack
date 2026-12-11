import {
  CalendarCheck2,
  Check,
  ChevronRight,
  Clock,
  Dumbbell,
  Flame,
  Footprints,
  Play,
  ShieldCheck,
  Trash2,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { getCurrentWeekDateISOs, getTodayDayIndex, WORKOUT_DAYS } from '../data/program';
import type { ActiveWorkoutDraft, CompletedSession, RecoveryDayLog, WeightUnit } from '../types/workout';
import { formatVolume, getEffectiveSetCount } from '../utils/progression';

interface WeeklyDashboardProps {
  history: CompletedSession[];
  activeDrafts: Record<number, ActiveWorkoutDraft>;
  recoveryLogs: Record<string, RecoveryDayLog>;
  deloadWeek: boolean;
  unit: WeightUnit;
  onToggleDeload: () => void;
  onSelectDay: (dayIndex: number) => void;
  onDeleteSession: (sessionId: string) => void;
}

export function WeeklyDashboard({
  history,
  activeDrafts,
  recoveryLogs,
  deloadWeek,
  unit,
  onToggleDeload,
  onSelectDay,
  onDeleteSession,
}: WeeklyDashboardProps) {
  const [confirmDeleteDay, setConfirmDeleteDay] = useState<number | null>(null);
  const todayIndex = getTodayDayIndex();
  const weekISOs = getCurrentWeekDateISOs();
  const weekSet = new Set(weekISOs);

  // Track latest completed session per training day in current Mon-Sun week
  const latestSessionByDayThisWeek = new Map<number, CompletedSession>();
  let weeklyVolumeKg = 0;
  let weeklySets = 0;

  const sortedHistory = [...history].sort((a, b) => b.completedAt - a.completedAt);
  for (const s of sortedHistory) {
    if (weekSet.has(s.dateISO)) {
      if (!latestSessionByDayThisWeek.has(s.dayIndex)) {
        latestSessionByDayThisWeek.set(s.dayIndex, s);
      }
      weeklyVolumeKg += s.totalVolumeKg;
      weeklySets += s.completedSets;
    }
  }

  // Completed recovery days this week (steps done OR any mobility checked)
  const completedRecoveryDaysThisWeek = new Set<number>();
  for (const dayIdx of [3, 7]) {
    const iso = weekISOs[dayIdx - 1];
    const log = recoveryLogs[`${iso}_day${dayIdx}`];
    if (log && (log.stepsDone || log.completedMobilityIds.length > 0)) {
      completedRecoveryDaysThisWeek.add(dayIdx);
    }
  }

  const todayDay = WORKOUT_DAYS.find((d) => d.dayIndex === todayIndex) ?? WORKOUT_DAYS[0];
  const todayDraft = activeDrafts[todayDay.dayIndex];
  const todayHasDraft = Boolean(
    todayDraft?.timerRunning ||
      todayDraft?.exercises.some((ex) => ex.sets.some((s) => s.completed))
  );
  const todayDone =
    todayDay.type === 'workout'
      ? latestSessionByDayThisWeek.has(todayDay.dayIndex)
      : completedRecoveryDaysThisWeek.has(todayDay.dayIndex);

  const todayTotalSets = todayDay.exercises.reduce(
    (sum, ex) => sum + getEffectiveSetCount(ex.sets, deloadWeek),
    0
  );

  return (
    <div className="space-y-5">
      {/* Weekly Stats Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="surface-card rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <CalendarCheck2 className="w-3.5 h-3.5 text-emerald-400" />
            Week Split
          </div>
          <p className="text-xl font-extrabold font-mono-num text-white mt-1">
            {latestSessionByDayThisWeek.size}
            <span className="text-slate-500 text-sm font-semibold"> / 5</span>
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Workouts done</p>
        </div>

        <div className="surface-card rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Flame className="w-3.5 h-3.5 text-cyan-400" />
            Sets
          </div>
          <p className="text-xl font-extrabold font-mono-num text-white mt-1">{weeklySets}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Logged this wk</p>
        </div>

        <div className="surface-card rounded-2xl p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <Dumbbell className="w-3.5 h-3.5 text-amber-400" />
            Volume
          </div>
          <p className="text-lg font-extrabold font-mono-num text-white mt-1 truncate">
            {weeklyVolumeKg > 0 ? formatVolume(weeklyVolumeKg, unit) : `0 ${unit}`}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Weekly load</p>
        </div>
      </div>

      {/* Today's Highlighted Session Hero Card */}
      <section
        aria-label="Today's workout"
        className="surface-card rounded-2xl p-5 relative overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                Today · {todayDay.fullDay}
              </span>
              {todayDone && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/20 text-emerald-300">
                  <Check className="w-3 h-3" /> Completed
                </span>
              )}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              Day {todayDay.dayIndex} — {todayDay.title}
            </h1>
            <p className="text-sm text-slate-300 mt-1">{todayDay.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-4">
          {todayDay.type === 'workout' ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800/90 text-xs font-medium text-slate-200">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />~{todayDay.estimatedMinutes} min
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800/90 text-xs font-medium text-slate-200 font-mono-num">
                <Dumbbell className="w-3.5 h-3.5 text-emerald-400" />
                {todayDay.exercises.length} lifts · {todayTotalSets} sets
              </span>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800/90 text-xs font-medium text-slate-200">
              <Footprints className="w-3.5 h-3.5 text-cyan-400" />
              8,000–10,000 steps + mobility
            </span>
          )}
        </div>

        <button
          id="quick-start-today-btn"
          type="button"
          onClick={() => onSelectDay(todayDay.dayIndex)}
          className="mt-4 w-full min-h-[50px] rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-emerald-950/40"
        >
          {todayDay.type === 'workout' ? (
            <>
              <Play className="w-4 h-4 fill-current" />
              {todayHasDraft
                ? `Resume Day ${todayDay.dayIndex} Workout`
                : todayDone
                  ? `Log Day ${todayDay.dayIndex} Again`
                  : `Start Day ${todayDay.dayIndex} Workout`}
            </>
          ) : (
            <>
              <Footprints className="w-4 h-4" />
              Open Today&apos;s Recovery Card
            </>
          )}
        </button>
      </section>

      {/* Deload Week Toggle Card */}
      <div
        className={`rounded-2xl p-4 border transition-colors ${
          deloadWeek
            ? 'bg-amber-500/10 border-amber-500/35'
            : 'surface-card border-slate-800/80'
        }`}
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                deloadWeek
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-slate-800/90 text-slate-300'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white">Deload Week Mode</h2>
                {deloadWeek && (
                  <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300">
                    Active
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Cuts working sets in half and automatically suggests <span className="text-amber-300 font-semibold">-15% weight</span> across every workout.
              </p>
            </div>
          </div>

          <button
            id="deload-week-toggle"
            type="button"
            role="switch"
            aria-checked={deloadWeek}
            onClick={onToggleDeload}
            className={`relative shrink-0 w-13 h-7 rounded-full transition-colors cursor-pointer ${
              deloadWeek ? 'bg-amber-500' : 'bg-slate-700'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                deloadWeek ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* 7-Day Mon–Sun Split */}
      <section aria-label="7-Day Training Split" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Weekly Split (Mon–Sun)
          </h2>
          <span className="text-[11px] text-slate-500 shrink-0">Tap any day to start</span>
        </div>

        <div className="space-y-2.5">
          {WORKOUT_DAYS.map((day) => {
            const isToday = day.dayIndex === todayIndex;
            const completedSession =
              day.type === 'workout'
                ? latestSessionByDayThisWeek.get(day.dayIndex) ?? null
                : null;
            const isCompleted =
              day.type === 'workout'
                ? Boolean(completedSession)
                : completedRecoveryDaysThisWeek.has(day.dayIndex);
            const draft = activeDrafts[day.dayIndex];
            const hasDraft = Boolean(
              draft?.timerRunning ||
                draft?.exercises.some((ex) => ex.sets.some((s) => s.completed))
            );
            const effectiveSets = day.exercises.reduce(
              (sum, sl) => sum + getEffectiveSetCount(sl.sets, deloadWeek),
              0
            );
            const confirmingDelete = confirmDeleteDay === day.dayIndex && Boolean(completedSession);

            return (
              <div
                key={day.dayIndex}
                className={`rounded-2xl transition-all overflow-hidden ${
                  isToday
                    ? 'bg-[#16202A] border border-emerald-500/40 shadow-md shadow-emerald-950/30'
                    : 'surface-card'
                }`}
              >
                <div className="p-4 flex items-center gap-3">
                  <button
                    id={`day-card-${day.dayIndex}`}
                    type="button"
                    onClick={() => onSelectDay(day.dayIndex)}
                    className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    {/* Day Pill & Completion Check */}
                    <div
                      className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 font-mono-num border ${
                        isCompleted
                          ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                          : isToday
                            ? 'bg-cyan-500/15 border-cyan-500/35 text-cyan-300'
                            : day.type === 'rest'
                              ? 'bg-slate-900/90 border-slate-800 text-slate-400'
                              : 'bg-slate-800/70 border-slate-700/70 text-slate-200'
                      }`}
                    >
                      {isCompleted ? (
                        <Check className="w-5 h-5 stroke-[2.8]" />
                      ) : (
                        <>
                          <span className="text-[10px] font-bold uppercase leading-none opacity-80">
                            {day.shortDay}
                          </span>
                          <span className="text-sm font-extrabold leading-tight mt-0.5">
                            D{day.dayIndex}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Day Info */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[15px] font-bold text-white">
                          {day.shortDay} · {day.title}
                        </span>
                        {isToday && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400">
                            Today
                          </span>
                        )}
                        {hasDraft && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-300">
                            <Zap className="w-2.5 h-2.5" /> In Progress
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 truncate mt-0.5">{day.subtitle}</p>
                      <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400">
                        {day.type === 'workout' ? (
                          <>
                            <span className="font-mono-num text-slate-300">
                              {day.exercises.length} exercises · {effectiveSets} sets
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3 h-3 text-slate-500" />~{day.estimatedMinutes}m
                            </span>
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-cyan-300/90">
                            <Footprints className="w-3 h-3" />
                            8k–10k steps · Recovery & Protein
                          </span>
                        )}
                      </div>
                    </div>
                  </button>

                  {completedSession && (
                    <button
                      id={`dashboard-delete-day-${day.dayIndex}`}
                      type="button"
                      onClick={() =>
                        setConfirmDeleteDay(confirmingDelete ? null : day.dayIndex)
                      }
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        confirmingDelete
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          : 'bg-slate-800/80 hover:bg-rose-500/15 text-slate-400 hover:text-rose-400'
                      }`}
                      aria-label={`Delete finished ${day.title} workout`}
                      title="Delete finished workout"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectDay(day.dayIndex)}
                    className="text-slate-500 hover:text-slate-300 p-1 cursor-pointer shrink-0"
                    aria-label={`Open ${day.title}`}
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>

                {confirmingDelete && completedSession && (
                  <div className="mx-4 mb-3 rounded-xl bg-rose-500/12 border border-rose-500/30 px-3 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-rose-200">
                      Delete finished {day.shortDay} workout ({completedSession.completedSets}{' '}
                      {completedSession.completedSets === 1 ? 'set' : 'sets'})?
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDay(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        id={`confirm-dashboard-delete-${day.dayIndex}`}
                        type="button"
                        onClick={() => {
                          onDeleteSession(completedSession.id);
                          setConfirmDeleteDay(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-extrabold text-white cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
