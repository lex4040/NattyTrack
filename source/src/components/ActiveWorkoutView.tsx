import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowLeftRight,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  Maximize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  StickyNote,
  Timer,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { EXERCISES, getDayByIndex, WORKOUT_DAYS } from '../data/program';
import type {
  ActiveWorkoutDraft,
  CompletedSession,
  ProgramExerciseSlot,
  WeightUnit,
} from '../types/workout';
import {
  checkDoubleProgression,
  displayToKg,
  formatDuration,
  formatWeight,
  getDeloadWeightKg,
  getDraftElapsedSeconds,
  getLastSessionForExercise,
  kgToDisplay,
} from '../utils/progression';

interface ActiveWorkoutViewProps {
  dayIndex: number;
  draft: ActiveWorkoutDraft;
  history: CompletedSession[];
  exerciseNotes: Record<string, string>;
  unit: WeightUnit;
  deloadWeek: boolean;
  onBack: () => void;
  onSwitchDay: (dayIndex: number) => void;
  onToggleUnit: () => void;
  onToggleWorkoutTimer: () => void;
  onResetWorkoutTimer: () => void;
  onUpdateSet: (
    slotId: string,
    setIndex: number,
    patch: Partial<{ weightKg: number | null; reps: number | null; rir: string; completed: boolean }>
  ) => void;
  onFillWeightDown: (slotId: string) => void;
  onToggleCompleteSet: (
    slotId: string,
    setIndex: number,
    restSeconds: number,
    exerciseName: string
  ) => void;
  onAddSet: (slotId: string, defaultRir: string) => void;
  onRemoveLastSet: (slotId: string) => void;
  onUpdateExerciseNote: (exerciseId: string, note: string) => void;
  onOpenFormModal: (slot: ProgramExerciseSlot, activeExerciseId: string) => void;
  onOpenPlateCalc: () => void;
  onStartManualRest: (restSeconds: number, exerciseName: string) => void;
  onFinishWorkout: () => void;
  onResetDraft: () => void;
}

function WeightNumericInput({
  valueKg,
  unit,
  placeholder,
  disabled,
  id,
  onChangeKg,
}: {
  valueKg: number | null;
  unit: WeightUnit;
  placeholder: string;
  disabled?: boolean;
  id: string;
  onChangeKg: (nextKg: number | null) => void;
}) {
  const [text, setText] = useState<string>(() => kgToDisplay(valueKg, unit));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(kgToDisplay(valueKg, unit));
    }
  }, [valueKg, unit, focused]);

  return (
    <input
      id={id}
      type="number"
      inputMode="decimal"
      enterKeyHint="done"
      step="any"
      min="0"
      disabled={disabled}
      value={text}
      placeholder={placeholder}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        setText(kgToDisplay(displayToKg(text, unit), unit));
      }}
      onChange={(e) => {
        const val = e.target.value;
        setText(val);
        onChangeKg(displayToKg(val, unit));
      }}
      className="w-full min-h-[42px] px-1.5 rounded-xl bg-[#0D1117] border border-slate-700/80 focus:border-emerald-500 focus:outline-none text-center font-mono-num text-sm font-bold text-white placeholder:text-slate-600 transition-colors"
    />
  );
}

export function ActiveWorkoutView({
  dayIndex,
  draft,
  history,
  exerciseNotes,
  unit,
  deloadWeek,
  onBack,
  onSwitchDay,
  onToggleUnit,
  onToggleWorkoutTimer,
  onResetWorkoutTimer,
  onUpdateSet,
  onFillWeightDown,
  onToggleCompleteSet,
  onAddSet,
  onRemoveLastSet,
  onUpdateExerciseNote,
  onOpenFormModal,
  onOpenPlateCalc,
  onStartManualRest,
  onFinishWorkout,
  onResetDraft,
}: ActiveWorkoutViewProps) {
  const day = getDayByIndex(dayIndex);
  const [stopMenuOpen, setStopMenuOpen] = useState(false);
  const [openNoteIds, setOpenNoteIds] = useState<Record<string, boolean>>({});
  const [elapsedSeconds, setElapsedSeconds] = useState(() => getDraftElapsedSeconds(draft));

  useEffect(() => {
    setElapsedSeconds(getDraftElapsedSeconds(draft));
    if (!draft.timerRunning) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds(getDraftElapsedSeconds(draft));
    }, 500);
    return () => window.clearInterval(interval);
  }, [draft]);

  const totalSets = draft.exercises.reduce((acc, ex) => acc + ex.sets.length, 0);
  const completedSets = draft.exercises.reduce(
    (acc, ex) => acc + ex.sets.filter((s) => s.completed).length,
    0
  );
  const progressPct = totalSets > 0 ? Math.round((completedSets / totalSets) * 100) : 0;

  const trainingDays = WORKOUT_DAYS.filter((d) => d.type === 'workout');

  return (
    <div className="space-y-4 pb-28">
      {/* Sticky Active Session Header (iPhone 13 notch safe-area aware) */}
      <div className="sticky top-0 z-30 -mx-4 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 bg-[#0B0E12]/94 backdrop-blur-md border-b border-slate-800/80">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              id="back-to-dashboard-btn"
              type="button"
              onClick={onBack}
              className="w-9 h-9 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Back to weekly dashboard"
            >
              <ArrowLeft className="w-4.5 h-4.5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-[15px] sm:text-base font-extrabold text-white leading-tight truncate">
                Day {day.dayIndex}: {day.title}
              </h1>
              <div className="flex items-center gap-1.5 mt-1">
                {/* Interactive Workout Timer + Pause/Play + Stop */}
                <button
                  id="workout-timer-toggle-btn"
                  type="button"
                  onClick={onToggleWorkoutTimer}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold font-mono-num shrink-0 border transition-colors cursor-pointer ${
                    draft.timerRunning
                      ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      : elapsedSeconds > 0
                        ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                        : 'bg-slate-800/90 border-slate-700 text-slate-300'
                  }`}
                  title={draft.timerRunning ? 'Pause workout timer' : 'Start workout timer'}
                >
                  {draft.timerRunning ? (
                    <Pause className="w-3 h-3" />
                  ) : (
                    <Play className="w-3 h-3 fill-current" />
                  )}
                  <span id="session-elapsed-timer">{formatDuration(elapsedSeconds)}</span>
                </button>

                {(draft.timerRunning || elapsedSeconds > 0 || completedSets > 0) && (
                  <button
                    id="workout-stop-btn"
                    type="button"
                    onClick={() => setStopMenuOpen((v) => !v)}
                    className={`w-6 h-6 rounded-md flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
                      stopMenuOpen
                        ? 'bg-rose-500/25 border-rose-500/50 text-rose-300'
                        : 'bg-slate-800/90 hover:bg-rose-500/20 border-slate-700 text-slate-300 hover:text-rose-300'
                    }`}
                    aria-label="Stop or reset workout"
                    title="Stop or reset workout"
                  >
                    <Square className="w-2.5 h-2.5 fill-current" />
                  </button>
                )}

                <span className="text-[11px] text-slate-400 font-mono-num truncate">
                  {completedSets}/{totalSets} ({progressPct}%)
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="open-plate-calc-btn"
              type="button"
              onClick={onOpenPlateCalc}
              className="w-9 h-9 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700/80 text-slate-300 hover:text-cyan-300 flex items-center justify-center cursor-pointer"
              aria-label="Barbell plate calculator"
              title="Barbell Plate Calculator"
            >
              <Calculator className="w-4 h-4" />
            </button>
            <button
              id="unit-toggle-btn"
              type="button"
              onClick={onToggleUnit}
              className="min-h-[36px] px-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700/80 text-xs font-extrabold font-mono-num uppercase text-cyan-300 cursor-pointer"
              title="Toggle kg / lb"
            >
              {unit}
            </button>
            <button
              id="finish-workout-btn"
              type="button"
              onClick={onFinishWorkout}
              disabled={completedSets === 0}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-extrabold flex items-center gap-1 transition-all cursor-pointer ${
                completedSets > 0
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md shadow-emerald-950/40'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Finish
            </button>
          </div>
        </div>

        {/* Stop / Reset Workout Action Strip */}
        {stopMenuOpen && (
          <div
            id="workout-stop-menu"
            className="mt-2.5 rounded-xl bg-[#141A24] border border-rose-500/30 p-2.5 flex flex-wrap items-center justify-between gap-2"
          >
            <span className="text-[11px] font-bold text-slate-200 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-rose-400" />
              Workout Controls
            </span>
            <div className="flex items-center gap-1.5">
              <button
                id="reset-timer-btn"
                type="button"
                onClick={() => {
                  onResetWorkoutTimer();
                  setStopMenuOpen(false);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-amber-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset 0:00
              </button>
              <button
                id="stop-discard-workout-btn"
                type="button"
                onClick={() => {
                  setStopMenuOpen(false);
                  onResetDraft();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-[11px] font-extrabold text-white inline-flex items-center gap-1 cursor-pointer"
              >
                <Square className="w-2.5 h-2.5 fill-current" />
                Stop Workout
              </button>
              <button
                type="button"
                onClick={() => setStopMenuOpen(false)}
                className="px-2 py-1.5 rounded-lg bg-slate-900 text-[11px] font-semibold text-slate-400 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* Session Progress Bar */}
        <div className="h-1.5 w-full rounded-full bg-slate-800/90 mt-2.5 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Quick 5-Day Switcher */}
        <div className="flex items-center gap-1.5 mt-2.5 overflow-x-auto pb-0.5 no-scrollbar">
          {trainingDays.map((td) => {
            const active = td.dayIndex === dayIndex;
            return (
              <button
                key={td.dayIndex}
                id={`workout-day-tab-${td.dayIndex}`}
                type="button"
                onClick={() => {
                  setStopMenuOpen(false);
                  onSwitchDay(td.dayIndex);
                }}
                className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                    : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-slate-800'
                }`}
              >
                D{td.dayIndex} {td.shortDay} · {td.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Deload Banner */}
      {(deloadWeek || draft.deloadActive) && (
        <div className="rounded-2xl bg-amber-500/12 border border-amber-500/30 px-4 py-3 flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-amber-300 shrink-0" />
          <div className="text-xs leading-relaxed">
            <span className="font-bold text-amber-200">Deload Week Active:</span>{' '}
            <span className="text-amber-100/85">
              Working sets cut in half and suggested loads reduced by -15% for optimal fatigue dissipation.
            </span>
          </div>
        </div>
      )}

      {/* Exercise Cards */}
      <div className="space-y-4">
        {day.exercises.map((slot, exerciseIdx) => {
          const loggedEx = draft.exercises.find((e) => e.slotId === slot.slotId);
          const activeExId = loggedEx?.exerciseId ?? slot.exerciseId;
          const exDef = EXERCISES[activeExId] ?? EXERCISES[slot.exerciseId];
          const isSwapped = activeExId !== slot.exerciseId;
          const displayCue = !isSwapped && slot.cueOverride ? slot.cueOverride : exDef.cue;

          const prevData = getLastSessionForExercise(history, activeExId);
          const progression = checkDoubleProgression(history, activeExId, slot.repMax);
          const sets = loggedEx?.sets ?? [];
          const exCompletedCount = sets.filter((s) => s.completed).length;
          const savedNote = exerciseNotes[activeExId] ?? '';
          const noteVisible = Boolean(openNoteIds[slot.slotId] || savedNote.trim().length > 0);
          const firstSetHasWeight = sets.length > 1 && sets[0]?.weightKg !== null && sets[0].weightKg > 0;

          return (
            <article
              key={slot.slotId}
              id={`exercise-card-${slot.slotId}`}
              className="surface-card rounded-2xl overflow-hidden"
            >
              {/* Card Header with Form Drawing */}
              <div className="p-4 flex gap-3.5 items-start">
                {/* Tappable Form Drawing Thumbnail (footer strip prevents any overlap with SVG text) */}
                <button
                  id={`form-drawing-btn-${slot.slotId}`}
                  type="button"
                  onClick={() => onOpenFormModal(slot, activeExId)}
                  className="group shrink-0 w-[114px] sm:w-[132px] rounded-xl bg-[#0B0F15] border border-slate-700/80 hover:border-emerald-400/60 overflow-hidden transition-colors cursor-pointer flex flex-col"
                  aria-label={`View ${exDef.name} form guide`}
                >
                  <div className="w-full aspect-[3/2] bg-[#0F141C]">
                    <img
                      src={exDef.svgPath}
                      alt={`${exDef.name} form diagram`}
                      className="w-full h-full object-contain"
                      loading="eager"
                    />
                  </div>
                  <div className="w-full py-1 px-2 bg-[#0D131C] border-t border-slate-800/80 flex items-center justify-center gap-1 text-[10px] font-bold text-slate-400 group-hover:text-emerald-300 transition-colors">
                    <span>Form Guide</span>
                    <Maximize2 className="w-2.5 h-2.5" />
                  </div>
                </button>

                {/* Exercise Metadata */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold font-mono-num text-slate-500">
                        {String(exerciseIdx + 1).padStart(2, '0')} · {exDef.targetMuscle.toUpperCase()}
                      </span>
                      <h2 className="text-[15px] sm:text-base font-extrabold text-white leading-snug">
                        {exDef.name}
                      </h2>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenNoteIds((prev) => ({
                            ...prev,
                            [slot.slotId]: !noteVisible,
                          }))
                        }
                        className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                          savedNote.trim()
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                            : 'bg-slate-800/80 hover:bg-slate-700 text-slate-400'
                        }`}
                        aria-label={`Toggle note for ${exDef.name}`}
                        title="Exercise setup note"
                      >
                        <StickyNote className="w-3.5 h-3.5" />
                      </button>
                      {slot.altExerciseId && (
                        <button
                          type="button"
                          onClick={() => onOpenFormModal(slot, activeExId)}
                          className="px-2 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-cyan-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          title="Swap exercise or view form"
                        >
                          <ArrowLeftRight className="w-3 h-3" />
                          Swap
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Prescription Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="px-2 py-0.5 rounded-md bg-slate-800/95 text-slate-100 text-[11px] font-bold font-mono-num border border-slate-700/70">
                      {sets.length} × {slot.repDisplay}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 border border-amber-500/25 text-[11px] font-bold font-mono-num">
                      {slot.rir} RIR
                    </span>
                    <button
                      type="button"
                      onClick={() => onStartManualRest(slot.restSeconds, exDef.name)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-500/12 hover:bg-cyan-500/22 text-cyan-300 border border-cyan-500/25 text-[11px] font-bold font-mono-num transition-colors cursor-pointer"
                      title="Start rest timer manually"
                    >
                      <Timer className="w-3 h-3" />
                      {formatDuration(slot.restSeconds)}
                    </button>
                    {exCompletedCount === sets.length && sets.length > 0 && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                        <Check className="w-3 h-3" /> Done
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Double Progression Alert Badge */}
              {progression.ready && !draft.deloadActive && (
                <div className="mx-4 mb-3 rounded-xl bg-emerald-500/14 border border-emerald-500/35 px-3 py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                    <TrendingUp className="w-4 h-4 shrink-0" />
                    <span>Ready to Increase Weight (+2.5–5%)</span>
                  </div>
                  {progression.suggestedNextKg !== null && (
                    <span className="text-[11px] font-mono-num font-bold text-emerald-200 shrink-0">
                      Try {formatWeight(progression.suggestedNextKg, unit)}
                    </span>
                  )}
                </div>
              )}

              {/* Concise Form Cue */}
              <div className="mx-4 mb-3 rounded-xl bg-[#0D1219] border border-slate-800/80 px-3 py-2">
                <p className="text-xs text-slate-300 leading-relaxed">{displayCue}</p>
              </div>

              {/* Persistent Per-Exercise Setup Note */}
              {noteVisible && (
                <div className="mx-4 mb-3">
                  <input
                    type="text"
                    enterKeyHint="done"
                    value={savedNote}
                    placeholder="Personal note (e.g. bench height, grip width, shoe/wedge)..."
                    onChange={(e) => onUpdateExerciseNote(activeExId, e.target.value)}
                    className="w-full min-h-[38px] px-3 rounded-xl bg-amber-500/8 border border-amber-500/25 focus:border-amber-400 focus:outline-none text-xs text-amber-100 placeholder:text-slate-500"
                  />
                </div>
              )}

              {/* Set-by-Set Logger Table */}
              <div className="px-2.5 sm:px-3 pb-3">
                <div className="grid grid-cols-[28px_minmax(52px,0.95fr)_minmax(58px,1fr)_minmax(48px,0.8fr)_minmax(42px,0.65fr)_42px] gap-1 sm:gap-1.5 px-1 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <span className="text-center">Set</span>
                  <span>Prev</span>
                  <span className="text-center">{unit.toUpperCase()}</span>
                  <span className="text-center">Reps</span>
                  <span className="text-center">RIR</span>
                  <span className="text-center">Done</span>
                </div>

                <div className="space-y-1.5">
                  {sets.map((setItem, sIdx) => {
                    const prevSet = prevData?.logged.sets[sIdx];
                    const hasPrev = Boolean(prevSet && prevSet.completed && prevSet.reps !== null);
                    const prevText = hasPrev
                      ? prevSet!.weightKg && prevSet!.weightKg > 0
                        ? `${kgToDisplay(prevSet!.weightKg, unit)}${unit}×${prevSet!.reps}`
                        : `BW×${prevSet!.reps}`
                      : '—';

                    const deloadHint =
                      draft.deloadActive && prevSet?.weightKg && prevSet.weightKg > 0
                        ? kgToDisplay(getDeloadWeightKg(prevSet.weightKg), unit)
                        : null;

                    const isFinalPartialSet = Boolean(
                      slot.lengthenedPartials && sIdx === sets.length - 1
                    );

                    return (
                      <div key={`${slot.slotId}-set-${sIdx}`} className="space-y-1">
                        <div
                          className={`grid grid-cols-[28px_minmax(52px,0.95fr)_minmax(58px,1fr)_minmax(48px,0.8fr)_minmax(42px,0.65fr)_42px] gap-1 sm:gap-1.5 items-center rounded-xl p-1 transition-colors ${
                            setItem.completed
                              ? 'bg-emerald-500/10 border border-emerald-500/25'
                              : isFinalPartialSet
                                ? 'bg-cyan-500/5 border border-cyan-500/20'
                                : 'bg-transparent border border-transparent'
                          }`}
                        >
                          {/* Set # */}
                          <div className="flex flex-col items-center justify-center">
                            <span
                              className={`w-7 h-7 rounded-lg font-mono-num text-xs font-extrabold flex items-center justify-center ${
                                setItem.completed
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : 'bg-slate-800/90 text-slate-300'
                              }`}
                            >
                              {sIdx + 1}
                            </span>
                          </div>

                          {/* Previous (tap to 1-click copy previous weight & reps!) */}
                          <div className="min-w-0">
                            {hasPrev ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateSet(slot.slotId, sIdx, {
                                    weightKg: draft.deloadActive && prevSet!.weightKg
                                      ? getDeloadWeightKg(prevSet!.weightKg)
                                      : prevSet!.weightKg,
                                    reps: prevSet!.reps,
                                  })
                                }
                                className="text-left w-full rounded-md px-1 py-0.5 hover:bg-slate-800/80 active:bg-slate-700/80 transition-colors cursor-pointer"
                                title="Tap to copy previous weight & reps"
                              >
                                <p className="text-[11px] font-mono-num text-cyan-300/90 truncate underline decoration-dotted underline-offset-2">
                                  {prevText}
                                </p>
                                {deloadHint && (
                                  <p className="text-[10px] font-mono-num text-amber-400">
                                    -15%: {deloadHint}
                                    {unit}
                                  </p>
                                )}
                              </button>
                            ) : (
                              <p className="text-[11px] font-mono-num text-slate-500 px-1">—</p>
                            )}
                          </div>

                          {/* Weight */}
                          <WeightNumericInput
                            id={`weight-${slot.slotId}-${sIdx}`}
                            valueKg={setItem.weightKg}
                            unit={unit}
                            placeholder={exDef.isBodyweight ? 'BW' : '0'}
                            onChangeKg={(nextKg) =>
                              onUpdateSet(slot.slotId, sIdx, { weightKg: nextKg })
                            }
                          />

                          {/* Reps */}
                          <input
                            id={`reps-${slot.slotId}-${sIdx}`}
                            type="number"
                            inputMode="numeric"
                            enterKeyHint="done"
                            min="0"
                            value={setItem.reps ?? ''}
                            placeholder={String(slot.repMin)}
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              onUpdateSet(slot.slotId, sIdx, {
                                reps: raw === '' ? null : Math.max(0, parseInt(raw, 10) || 0),
                              });
                            }}
                            className="w-full min-h-[42px] px-1 rounded-xl bg-[#0D1117] border border-slate-700/80 focus:border-emerald-500 focus:outline-none text-center font-mono-num text-sm font-bold text-white placeholder:text-slate-600 transition-colors"
                          />

                          {/* RIR */}
                          <input
                            id={`rir-${slot.slotId}-${sIdx}`}
                            type="text"
                            enterKeyHint="done"
                            value={setItem.rir}
                            placeholder={slot.rir}
                            onChange={(e) =>
                              onUpdateSet(slot.slotId, sIdx, { rir: e.target.value })
                            }
                            className="w-full min-h-[42px] px-1 rounded-xl bg-[#0D1117] border border-slate-700/80 focus:border-amber-400 focus:outline-none text-center font-mono-num text-xs font-bold text-amber-300 placeholder:text-slate-600 transition-colors"
                          />

                          {/* Complete Checkmark Button */}
                          <button
                            id={`complete-${slot.slotId}-${sIdx}`}
                            type="button"
                            onClick={() =>
                              onToggleCompleteSet(
                                slot.slotId,
                                sIdx,
                                slot.restSeconds,
                                exDef.name
                              )
                            }
                            className={`w-[40px] h-[42px] mx-auto rounded-xl flex items-center justify-center transition-all cursor-pointer active:scale-95 ${
                              setItem.completed
                                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-950/50'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-400 border border-slate-700/80'
                            }`}
                            aria-label={`Mark set ${sIdx + 1} of ${exDef.name} ${
                              setItem.completed ? 'incomplete' : 'complete'
                            }`}
                          >
                            <Check className="w-5 h-5 stroke-[2.8]" />
                          </button>
                        </div>

                        {/* Lengthened Partials Badge on Final Set */}
                        {isFinalPartialSet && slot.lengthenedPartials && (
                          <div className="mx-1 px-2.5 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25 flex items-center gap-1.5 text-[11px] font-semibold text-cyan-300">
                            <Sparkles className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                            <span>Final Set Bonus: {slot.lengthenedPartials}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Add / Fill Weight / Remove Set Row */}
                <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-slate-800/70 px-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onAddSet(slot.slotId, slot.rir)}
                      className="text-xs font-semibold text-slate-400 hover:text-emerald-300 flex items-center gap-1 py-1 px-2 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Set
                    </button>
                    {firstSetHasWeight && (
                      <button
                        type="button"
                        onClick={() => onFillWeightDown(slot.slotId)}
                        className="text-xs font-semibold text-cyan-400/90 hover:text-cyan-300 flex items-center gap-1 py-1 px-2 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer"
                        title="Copy Set 1 weight to remaining sets"
                      >
                        <ArrowDownToLine className="w-3.5 h-3.5" />
                        Copy S1
                      </button>
                    )}
                  </div>
                  {sets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveLastSet(slot.slotId)}
                      className="text-xs font-semibold text-slate-500 hover:text-rose-400 flex items-center gap-1 py-1 px-2 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Bottom Finish Action */}
      <div className="surface-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Flame className="w-4 h-4 text-emerald-400" />
            {completedSets} of {totalSets} {totalSets === 1 ? 'set' : 'sets'} logged
          </span>
          <button
            type="button"
            onClick={onResetDraft}
            className="text-rose-400/90 hover:text-rose-300 font-semibold cursor-pointer"
          >
            Stop &amp; Discard
          </button>
        </div>

        <button
          id="finish-workout-bottom-btn"
          type="button"
          onClick={onFinishWorkout}
          disabled={completedSets === 0}
          className={`w-full min-h-[50px] rounded-xl text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            completedSets > 0
              ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-950/40'
              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
          }`}
        >
          <CheckCircle2 className="w-5 h-5" />
          {completedSets > 0
            ? `Finish Workout & Save (${completedSets} ${completedSets === 1 ? 'Set' : 'Sets'})`
            : 'Check Off at Least 1 Set to Finish'}
        </button>
      </div>
    </div>
  );
}
