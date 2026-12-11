import { Award, CheckCircle2, Clock, Flame, TrendingUp, Trophy, X } from 'lucide-react';
import type { SessionSummaryData, WeightUnit } from '../types/workout';
import { formatDuration, formatVolume, formatWeight } from '../utils/progression';

interface WorkoutSummaryModalProps {
  summary: SessionSummaryData;
  unit: WeightUnit;
  onClose: () => void;
}

export function WorkoutSummaryModal({ summary, unit, onClose }: WorkoutSummaryModalProps) {
  const { session, newPRs, progressionUnlocked } = summary;

  return (
    <div
      id="workout-summary-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="summary-modal-title"
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#11161E] border border-slate-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 text-xs font-bold uppercase tracking-wider mb-2">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Session Complete
              </div>
              <h2 id="summary-modal-title" className="text-xl font-extrabold text-white">
                Day {session.dayIndex}: {session.dayTitle}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Saved offline to your NattyTrack log
                {session.deloadSession ? ' · Deload Session' : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
              aria-label="Close summary"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Core Stats */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl surface-inset p-3 text-center">
              <Clock className="w-4 h-4 text-cyan-400 mx-auto mb-1" />
              <p className="text-lg font-bold font-mono-num text-white">
                {formatDuration(session.durationSeconds)}
              </p>
              <p className="text-[11px] text-slate-400 font-medium">Duration</p>
            </div>
            <div className="rounded-xl surface-inset p-3 text-center">
              <Flame className="w-4 h-4 text-emerald-400 mx-auto mb-1" />
              <p className="text-lg font-bold font-mono-num text-white">
                {session.completedSets}
              </p>
              <p className="text-[11px] text-slate-400 font-medium">Sets Done</p>
            </div>
            <div className="rounded-xl surface-inset p-3 text-center">
              <Award className="w-4 h-4 text-amber-400 mx-auto mb-1" />
              <p className="text-base font-bold font-mono-num text-white leading-7">
                {formatVolume(session.totalVolumeKg, unit)}
              </p>
              <p className="text-[11px] text-slate-400 font-medium">Volume</p>
            </div>
          </div>

          {/* New PRs */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Trophy className="w-4 h-4" />
              New Personal Records ({newPRs.length})
            </div>
            {newPRs.length > 0 ? (
              <div className="space-y-2">
                {newPRs.map((pr) => (
                  <div
                    key={`${pr.exerciseId}-${pr.type}`}
                    className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{pr.exerciseName}</p>
                      <p className="text-[11px] text-amber-300/90">
                        {pr.type === 'weight' ? 'Top Weight PR' : 'Estimated 1RM PR'}
                      </p>
                    </div>
                    <div className="text-right font-mono-num shrink-0">
                      <p className="text-sm font-bold text-amber-300">
                        {formatWeight(pr.newValueKg, unit)}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        prev {formatWeight(pr.previousValueKg, unit)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 rounded-xl surface-inset px-3.5 py-2.5">
                Baseline recorded! Complete future sessions on this day to automatically detect new weight and est. 1RM PRs.
              </p>
            )}
          </div>

          {/* Double Progression Unlocked */}
          {progressionUnlocked.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
                <TrendingUp className="w-4 h-4" />
                Ready to Increase Weight Next Session
              </div>
              <div className="space-y-1.5">
                {progressionUnlocked.map((item) => (
                  <div
                    key={item.exerciseId}
                    className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3.5 py-2 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {item.exerciseName}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-300 shrink-0">
                      +2.5–5% next time
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            id="finish-summary-done-btn"
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm transition-colors cursor-pointer"
          >
            Back to Weekly Split
          </button>
        </div>
      </div>
    </div>
  );
}
