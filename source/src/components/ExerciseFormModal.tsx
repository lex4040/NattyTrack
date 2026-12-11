import { ArrowLeftRight, CheckCircle2, Dumbbell, ShieldAlert, Sparkles, Timer, X } from 'lucide-react';
import { EXERCISES } from '../data/program';
import type { ProgramExerciseSlot } from '../types/workout';

interface ExerciseFormModalProps {
  slot: ProgramExerciseSlot;
  activeExerciseId: string;
  onClose: () => void;
  onSwapExercise?: (slotId: string, nextExerciseId: string) => void;
}

export function ExerciseFormModal({
  slot,
  activeExerciseId,
  onClose,
  onSwapExercise,
}: ExerciseFormModalProps) {
  const exercise = EXERCISES[activeExerciseId] ?? EXERCISES[slot.exerciseId];
  const hasAlt = Boolean(slot.altExerciseId);
  const isUsingAlt = hasAlt && activeExerciseId === slot.altExerciseId;
  const swapTargetId = hasAlt
    ? isUsingAlt
      ? slot.exerciseId
      : slot.altExerciseId!
    : null;
  const swapTarget = swapTargetId ? EXERCISES[swapTargetId] : null;
  const displayCue = !isUsingAlt && slot.cueOverride ? slot.cueOverride : exercise.cue;

  return (
    <div
      id="exercise-form-modal-backdrop"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="form-modal-title"
    >
      <div
        className="w-full max-w-lg max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#11161E] border border-slate-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 bg-[#11161E]/95 backdrop-blur border-b border-slate-800/80">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
                {exercise.targetMuscle}
              </span>
              {isUsingAlt && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-cyan-500/15 text-cyan-300 border border-cyan-500/25">
                  Alt Active
                </span>
              )}
            </div>
            <h2 id="form-modal-title" className="text-lg font-bold text-white truncate">
              {exercise.name}
            </h2>
          </div>
          <button
            id="close-form-modal-btn"
            type="button"
            onClick={onClose}
            className="shrink-0 w-10 h-10 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close form modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Enlarged SVG Diagram */}
          <div className="rounded-2xl bg-[#0B0F15] border border-slate-800/90 p-3 flex flex-col items-center">
            <img
              src={exercise.svgPath}
              alt={`${exercise.name} form diagram`}
              className="w-full max-w-[400px] aspect-[3/2] object-contain rounded-xl"
            />
            <div className="w-full flex flex-wrap items-center justify-between gap-2 mt-3 pt-2.5 border-t border-slate-800/70">
              <div className="flex flex-wrap items-center gap-1.5">
                <Dumbbell className="w-3.5 h-3.5 text-slate-400 mr-0.5" />
                {exercise.equipment.map((gear) => (
                  <span
                    key={gear}
                    className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-800/90 text-slate-200 border border-slate-700/70"
                  >
                    {gear}
                  </span>
                ))}
              </div>
              <span className="text-[11px] font-mono-num text-emerald-400 font-semibold">
                Target: {exercise.targetMuscle}
              </span>
            </div>
          </div>

          {/* Key Program Cue */}
          <div className="rounded-xl bg-emerald-500/8 border border-emerald-500/20 px-4 py-3">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-400 mb-1">
              Primary Form Cue
            </p>
            <p className="text-sm text-slate-100 leading-relaxed">{displayCue}</p>
          </div>

          {/* Step-by-Step Execution Cues */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Execution Breakdown
            </h3>

            <div className="rounded-xl surface-inset p-3.5 flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/12 text-cyan-400 flex items-center justify-center shrink-0 mt-0.5">
                <Timer className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-cyan-300">
                  Eccentric Tempo
                </p>
                <p className="text-sm text-slate-200 mt-0.5 leading-relaxed">
                  {exercise.executionSteps.eccentricTempo}
                </p>
              </div>
            </div>

            <div className="rounded-xl surface-inset p-3.5 flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/12 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-300">
                  Stretch & Peak Tension
                </p>
                <p className="text-sm text-slate-200 mt-0.5 leading-relaxed">
                  {exercise.executionSteps.stretchCue}
                </p>
              </div>
            </div>

            <div className="rounded-xl surface-inset p-3.5 flex gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/12 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                <ShieldAlert className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-amber-300">
                  Safety Note
                </p>
                <p className="text-sm text-slate-200 mt-0.5 leading-relaxed">
                  {exercise.executionSteps.safetyNote}
                </p>
              </div>
            </div>
          </div>

          {/* Alternative Exercise Swap */}
          {swapTarget && onSwapExercise && (
            <div className="rounded-2xl bg-slate-900/90 border border-slate-700/80 p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  {isUsingAlt ? 'Switch Back to Primary' : 'Alternative Exercise Swap'}
                </div>
                <span className="text-[11px] text-slate-400">
                  Same muscle stimulus
                </span>
              </div>

              <div className="flex items-center gap-3">
                <img
                  src={swapTarget.svgPath}
                  alt={swapTarget.name}
                  className="w-20 h-14 object-contain rounded-lg bg-[#0B0F15] border border-slate-800 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-white leading-snug">{swapTarget.name}</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {swapTarget.equipment.join(' · ')}
                  </p>
                </div>
                <button
                  id="swap-exercise-btn"
                  type="button"
                  onClick={() => onSwapExercise(slot.slotId, swapTarget.id)}
                  className="shrink-0 min-h-[42px] px-3.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Swap
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[46px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Got It — Back to Workout
          </button>
        </div>
      </div>
    </div>
  );
}
