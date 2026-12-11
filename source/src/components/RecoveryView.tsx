import {
  ArrowLeft,
  Beef,
  Check,
  Footprints,
  Moon,
  Sparkles,
} from 'lucide-react';
import { getDayByIndex, getLocalDateISO } from '../data/program';
import type { AppSettings, RecoveryDayLog } from '../types/workout';
import { displayToKg, kgToDisplay } from '../utils/progression';

interface RecoveryViewProps {
  dayIndex: number; // 3 (Wed) or 7 (Sun)
  log: RecoveryDayLog;
  settings: AppSettings;
  onBack: () => void;
  onUpdateLog: (next: RecoveryDayLog) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
}

export function RecoveryView({
  dayIndex,
  log,
  settings,
  onBack,
  onUpdateLog,
  onUpdateSettings,
}: RecoveryViewProps) {
  const day = getDayByIndex(dayIndex);
  const recovery = day.recoveryDefaults!;

  const stepPct = Math.min(100, Math.round((log.stepsCount / recovery.stepGoalMin) * 100));

  const minProtein = Math.round(settings.bodyweightKg * 1.6);
  const maxProtein = Math.round(settings.bodyweightKg * 2.2);
  const targetProtein = Math.round(settings.bodyweightKg * settings.proteinMultiplier);
  const perMeal = Math.round(targetProtein / Math.max(1, settings.mealsPerDay));

  const toggleMobility = (id: string) => {
    const exists = log.completedMobilityIds.includes(id);
    const nextIds = exists
      ? log.completedMobilityIds.filter((x) => x !== id)
      : [...log.completedMobilityIds, id];
    onUpdateLog({ ...log, completedMobilityIds: nextIds });
  };

  const addSteps = (delta: number) => {
    const nextSteps = Math.max(0, log.stepsCount + delta);
    onUpdateLog({
      ...log,
      stepsCount: nextSteps,
      stepsDone: nextSteps >= recovery.stepGoalMin ? true : log.stepsDone,
    });
  };

  return (
    <div className="space-y-5 pb-24">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button
          id="recovery-back-btn"
          type="button"
          onClick={onBack}
          className="w-10 h-10 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
          aria-label="Back to dashboard"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-400">
            Day {day.dayIndex} · {day.fullDay} · {getLocalDateISO()}
          </span>
          <h1 className="text-xl font-extrabold text-white">
            {day.title.includes('Recovery') ? day.title : `${day.title} & Recovery`}
          </h1>
        </div>
      </div>

      {/* Daily Step Counter Checklist */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 text-cyan-300 flex items-center justify-center shrink-0">
              <Footprints className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">Daily Step Target</h2>
              <p className="text-xs text-slate-400">Goal: {recovery.stepGoalLabel}</p>
            </div>
          </div>

          <button
            id="recovery-steps-check-btn"
            type="button"
            onClick={() => onUpdateLog({ ...log, stepsDone: !log.stepsDone })}
            className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              log.stepsDone
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 border border-slate-700'
            }`}
          >
            <Check className="w-4 h-4 stroke-[2.8]" />
            {log.stepsDone ? 'Goal Hit' : 'Mark Done'}
          </button>
        </div>

        {/* Step Input & Progress */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <input
              id="recovery-steps-input"
              type="number"
              inputMode="numeric"
              min="0"
              step="500"
              value={log.stepsCount || ''}
              placeholder="0"
              onChange={(e) => {
                const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                onUpdateLog({
                  ...log,
                  stepsCount: val,
                  stepsDone: val >= recovery.stepGoalMin ? true : log.stepsDone,
                });
              }}
              className="w-36 min-h-[44px] px-3 rounded-xl bg-[#0D1117] border border-slate-700/80 focus:border-cyan-400 focus:outline-none font-mono-num text-base font-bold text-white"
            />
            <div className="flex items-center gap-1.5">
              {[1000, 2500].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() => addSteps(inc)}
                  className="min-h-[40px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold font-mono-num text-cyan-300 cursor-pointer"
                >
                  +{(inc / 1000).toFixed(inc % 1000 === 0 ? 0 : 1)}k
                </button>
              ))}
            </div>
          </div>

          <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                log.stepsDone || stepPct >= 100
                  ? 'bg-emerald-500'
                  : 'bg-gradient-to-r from-cyan-500 to-emerald-400'
              }`}
              style={{ width: `${stepPct}%` }}
            />
          </div>
          <div className="flex justify-between text-[11px] font-mono-num text-slate-400">
            <span>{log.stepsCount.toLocaleString()} steps</span>
            <span>{stepPct}% of 8,000 min</span>
          </div>
        </div>
      </section>

      {/* 5-Minute Mobility Checklist */}
      <section className="surface-card rounded-2xl p-5 space-y-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-white">
              Optional 5-Minute Mobility Checklist
            </h2>
            <p className="text-xs text-slate-400">
              Keep joints mobile without adding systemic fatigue
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          {recovery.mobilityTasks.map((task) => {
            const checked = log.completedMobilityIds.includes(task.id);
            return (
              <div
                key={task.id}
                className={`rounded-xl p-3.5 border transition-colors ${
                  checked
                    ? 'bg-emerald-500/10 border-emerald-500/30'
                    : 'surface-inset border-slate-800/80'
                }`}
              >
                <div className="flex items-start gap-3">
                  <button
                    id={`mobility-check-${task.id}`}
                    type="button"
                    onClick={() => toggleMobility(task.id)}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors cursor-pointer ${
                      checked
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 border border-slate-700 text-transparent'
                    }`}
                    aria-label={`Toggle ${task.label}`}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-bold ${
                        checked ? 'text-emerald-300 line-through' : 'text-white'
                      }`}
                    >
                      {task.label}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{task.detail}</p>
                    {task.svgPath && (
                      <div className="mt-3 rounded-xl bg-[#0B0F15] border border-slate-800 p-2 max-w-[220px]">
                        <img
                          src={task.svgPath}
                          alt={task.label}
                          className="w-full aspect-[3/2] object-contain"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sunday Sleep & Recovery Tracking Note */}
      {recovery.hasSleepJournal && (
        <section className="surface-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-300 flex items-center justify-center shrink-0">
              <Moon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">Recovery &amp; Sleep Tracking</h2>
              <p className="text-xs text-slate-400">
                Log sleep hours &amp; joint readiness before Monday Upper Body
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="sleep-hours-input"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5"
              >
                Sleep (hrs)
              </label>
              <input
                id="sleep-hours-input"
                type="number"
                step="0.5"
                min="0"
                max="16"
                value={log.sleepHours ?? ''}
                placeholder="8.0"
                onChange={(e) =>
                  onUpdateLog({
                    ...log,
                    sleepHours: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                className="w-full min-h-[42px] px-3 rounded-xl bg-[#0D1117] border border-slate-700/80 font-mono-num text-sm font-bold text-white"
              />
            </div>

            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Sleep Quality
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['great', 'good', 'fair', 'poor'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onUpdateLog({ ...log, sleepQuality: q })}
                    className={`py-1.5 rounded-lg text-[11px] font-bold capitalize cursor-pointer border ${
                      log.sleepQuality === q
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="recovery-note-input"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5"
            >
              Weekly Recovery Note
            </label>
            <textarea
              id="recovery-note-input"
              rows={3}
              value={log.recoveryNote ?? ''}
              placeholder="Soreness check, joint feel, energy, or adjustments for next week..."
              onChange={(e) => onUpdateLog({ ...log, recoveryNote: e.target.value })}
              className="w-full rounded-xl bg-[#0D1117] border border-slate-700/80 focus:border-emerald-500 focus:outline-none p-3 text-sm text-slate-100 placeholder:text-slate-600"
            />
          </div>
        </section>
      )}

      {/* Quick Protein Target Calculator (1.6 - 2.2 g/kg) */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
            <Beef className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-white">
              Protein Target Calculator (1.6–2.2 g/kg)
            </h2>
            <p className="text-xs text-slate-400">
              Evidence-based hypertrophy intake range
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="protein-bw-input"
              className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5"
            >
              Bodyweight ({settings.unit})
            </label>
            <input
              id="protein-bw-input"
              type="number"
              inputMode="decimal"
              min="30"
              max="350"
              value={kgToDisplay(settings.bodyweightKg, settings.unit)}
              onChange={(e) => {
                const kg = displayToKg(e.target.value, settings.unit);
                if (kg !== null && kg > 0) {
                  onUpdateSettings({ bodyweightKg: kg });
                }
              }}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1117] border border-slate-700/80 focus:border-emerald-500 focus:outline-none font-mono-num text-base font-bold text-white"
            />
          </div>

          <div>
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              Meals / Day
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {[3, 4, 5].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdateSettings({ mealsPerDay: m })}
                  className={`min-h-[44px] rounded-xl font-mono-num text-sm font-bold border cursor-pointer ${
                    settings.mealsPerDay === m
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-[#0D1117] border-slate-800 text-slate-400'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Multiplier slider */}
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-slate-400">Target Intensity</span>
            <span className="font-mono-num font-bold text-emerald-400">
              {settings.proteinMultiplier.toFixed(1)} g/kg
            </span>
          </div>
          <input
            id="protein-multiplier-slider"
            type="range"
            min="1.6"
            max="2.2"
            step="0.1"
            value={settings.proteinMultiplier}
            onChange={(e) =>
              onUpdateSettings({ proteinMultiplier: Number(e.target.value) })
            }
            className="w-full accent-emerald-500 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] font-mono-num text-slate-500 mt-0.5">
            <span>1.6 g/kg (Min)</span>
            <span>1.9 g/kg</span>
            <span>2.2 g/kg (Upper)</span>
          </div>
        </div>

        {/* Result readout */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl surface-inset p-3 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Daily Range
            </p>
            <p className="text-sm font-extrabold font-mono-num text-slate-100 mt-1">
              {minProtein}–{maxProtein}g
            </p>
          </div>
          <div className="rounded-xl bg-emerald-500/12 border border-emerald-500/30 p-3 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              Your Target
            </p>
            <p className="text-base font-extrabold font-mono-num text-emerald-300 mt-0.5">
              {targetProtein}g
            </p>
          </div>
          <div className="rounded-xl surface-inset p-3 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Per Meal ({settings.mealsPerDay})
            </p>
            <p className="text-sm font-extrabold font-mono-num text-cyan-300 mt-1">
              ~{perMeal}g
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
