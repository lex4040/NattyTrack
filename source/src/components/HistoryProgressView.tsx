import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Database,
  Trash2,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { EXERCISES } from '../data/program';
import type { CompletedSession, WeightUnit } from '../types/workout';
import {
  formatDuration,
  formatVolume,
  formatWeight,
  getExerciseProgressionSeries,
  kgToDisplay,
} from '../utils/progression';

interface HistoryProgressViewProps {
  history: CompletedSession[];
  unit: WeightUnit;
  onDeleteSession: (sessionId: string) => void;
  onLoadDemoHistory: () => void;
}

type ChartMetric = 'topWeight' | 'est1RM' | 'volume';

export function HistoryProgressView({
  history,
  unit,
  onDeleteSession,
  onLoadDemoHistory,
}: HistoryProgressViewProps) {
  const [selectedMetric, setSelectedMetric] = useState<ChartMetric>('topWeight');
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [selectedDateFilter, setSelectedDateFilter] = useState<string | null>(null);

  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Exercises that appear in history first, followed by all remaining program exercises
  const exerciseOptions = useMemo(() => {
    const loggedIds = new Set<string>();
    for (const s of history) {
      for (const ex of s.exercises) {
        if (ex.sets.some((st) => st.completed)) {
          loggedIds.add(ex.exerciseId);
        }
      }
    }
    const allDefs = Object.values(EXERCISES);
    const logged = allDefs.filter((e) => loggedIds.has(e.id));
    const rest = allDefs.filter((e) => !loggedIds.has(e.id));
    return [...logged, ...rest];
  }, [history]);

  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    () => exerciseOptions[0]?.id ?? 'flat-db-bench-press'
  );

  const activeExerciseId = EXERCISES[selectedExerciseId]
    ? selectedExerciseId
    : exerciseOptions[0]?.id ?? 'flat-db-bench-press';

  const series = useMemo(
    () => getExerciseProgressionSeries(history, activeExerciseId),
    [history, activeExerciseId]
  );

  // Build calendar cells
  const sessionsByDate = useMemo(() => {
    const map = new Map<string, CompletedSession[]>();
    for (const s of history) {
      const arr = map.get(s.dateISO) ?? [];
      arr.push(s);
      map.set(s.dateISO, arr);
    }
    return map;
  }, [history]);

  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  const monthLabel = calendarMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7; // Mon = 0 .. Sun = 6

  const sortedHistory = useMemo(() => {
    const list = [...history].sort((a, b) => b.completedAt - a.completedAt);
    if (!selectedDateFilter) return list;
    return list.filter((s) => s.dateISO === selectedDateFilter);
  }, [history, selectedDateFilter]);

  // Compute SVG chart coordinates
  const chartValues = series.map((pt) => {
    if (selectedMetric === 'topWeight') return Number(kgToDisplay(pt.topWeightKg, unit)) || 0;
    if (selectedMetric === 'est1RM') return Number(kgToDisplay(pt.est1RMKg, unit)) || 0;
    return unit === 'kg' ? pt.totalVolumeKg : Math.round(pt.totalVolumeKg * 2.20462);
  });

  const bestWeightKg = series.length > 0 ? Math.max(...series.map((p) => p.topWeightKg)) : 0;
  const best1RMKg = series.length > 0 ? Math.max(...series.map((p) => p.est1RMKg)) : 0;
  const bestVolumeKg = series.length > 0 ? Math.max(...series.map((p) => p.totalVolumeKg)) : 0;

  return (
    <div className="space-y-5 pb-24">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-white">History &amp; Progress</h1>
          <p className="text-xs text-slate-400">
            Track strength overload, volume trends, and completed sessions
          </p>
        </div>
        {history.length === 0 && (
          <button
            id="load-demo-history-btn"
            type="button"
            onClick={onLoadDemoHistory}
            className="shrink-0 min-h-[38px] px-3 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            Load Demo Data
          </button>
        )}
      </div>

      {/* Exercise Progression Chart Card */}
      <section className="surface-card rounded-2xl p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
            <TrendingUp className="w-4 h-4" />
            Progression Chart
          </div>
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 shrink-0">
            {(
              [
                { id: 'topWeight', label: 'Weight' },
                { id: 'est1RM', label: 'Est. 1RM' },
                { id: 'volume', label: 'Volume' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMetric(m.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  selectedMetric === m.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Exercise Selector */}
        <select
          id="chart-exercise-select"
          value={activeExerciseId}
          onChange={(e) => setSelectedExerciseId(e.target.value)}
          className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1117] border border-slate-700/80 text-sm font-bold text-white focus:border-emerald-500 focus:outline-none"
        >
          {exerciseOptions.map((ex) => (
            <option key={ex.id} value={ex.id} className="bg-[#0D1117]">
              {ex.name} ({ex.targetMuscle})
            </option>
          ))}
        </select>

        {/* PR Mini Stats */}
        {series.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl surface-inset p-2.5 text-center">
              <p className="text-[10px] font-bold uppercase text-slate-400">Best Load</p>
              <p className="text-sm font-extrabold font-mono-num text-white mt-0.5">
                {bestWeightKg > 0 ? formatWeight(bestWeightKg, unit) : 'BW'}
              </p>
            </div>
            <div className="rounded-xl surface-inset p-2.5 text-center">
              <p className="text-[10px] font-bold uppercase text-slate-400">Best Est. 1RM</p>
              <p className="text-sm font-extrabold font-mono-num text-emerald-400 mt-0.5">
                {best1RMKg > 0 ? formatWeight(best1RMKg, unit) : '—'}
              </p>
            </div>
            <div className="rounded-xl surface-inset p-2.5 text-center">
              <p className="text-[10px] font-bold uppercase text-slate-400">Peak Volume</p>
              <p className="text-sm font-extrabold font-mono-num text-cyan-300 mt-0.5">
                {bestVolumeKg > 0 ? formatVolume(bestVolumeKg, unit) : '—'}
              </p>
            </div>
          </div>
        )}

        {/* Responsive SVG Line Chart */}
        {series.length > 0 ? (
          <div className="rounded-xl bg-[#0B0F15] border border-slate-800/90 p-3">
            {(() => {
              const W = 340;
              const H = 160;
              const padL = 38;
              const padR = 16;
              const padT = 16;
              const padB = 26;
              const plotW = W - padL - padR;
              const plotH = H - padT - padB;

              const minVal = Math.min(...chartValues);
              const maxVal = Math.max(...chartValues);
              const rawSpread = maxVal - minVal;
              const margin =
                rawSpread === 0
                  ? Math.max(2, Math.ceil(maxVal * 0.1))
                  : Math.max(2, Math.ceil(rawSpread * 0.2));
              const yMin = Math.max(0, Math.floor(minVal - margin));
              const yMax = Math.ceil(maxVal + margin);
              const yRange = Math.max(2, yMax - yMin);

              const pts = chartValues.map((val, idx) => {
                const x =
                  chartValues.length === 1
                    ? padL + plotW / 2
                    : padL + (idx / (chartValues.length - 1)) * plotW;
                const y = padT + plotH - ((val - yMin) / yRange) * plotH;
                return { x, y, val, label: series[idx].label };
              });

              const polyPoints = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
              const areaPath =
                pts.length > 1
                  ? `M ${pts[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} ` +
                    pts.map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') +
                    ` L ${pts[pts.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`
                  : '';

              return (
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-40 overflow-visible">
                  <defs>
                    <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity="0.32" />
                      <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                    </linearGradient>
                  </defs>

                  {/* Horizontal guide lines */}
                  {[0, 0.5, 1].map((frac) => {
                    const y = padT + plotH * (1 - frac);
                    const tickVal = Math.round(yMin + yRange * frac);
                    return (
                      <g key={frac}>
                        <line
                          x1={padL}
                          y1={y}
                          x2={W - padR}
                          y2={y}
                          stroke="#1E293B"
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={padL - 6}
                          y={y + 3}
                          textAnchor="end"
                          fontSize="9"
                          fill="#64748B"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {tickVal}
                        </text>
                      </g>
                    );
                  })}

                  {areaPath && <path d={areaPath} fill="url(#chartGrad)" />}

                  {pts.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={polyPoints}
                    />
                  )}

                  {pts.map((p, idx) => (
                    <g key={idx}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="4"
                        fill="#0B0F15"
                        stroke="#06B6D4"
                        strokeWidth="2.2"
                      />
                      <text
                        x={p.x}
                        y={p.y - 8}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="700"
                        fill="#E2E8F0"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {p.val}
                      </text>
                      <text
                        x={p.x}
                        y={H - 6}
                        textAnchor="middle"
                        fontSize="9"
                        fill="#64748B"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {p.label}
                      </text>
                    </g>
                  ))}
                </svg>
              );
            })()}
          </div>
        ) : (
          <div className="rounded-xl surface-inset p-6 text-center space-y-2">
            <Trophy className="w-6 h-6 text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-300">No logged sessions yet</p>
            <p className="text-xs text-slate-500">
              Complete a workout containing {EXERCISES[activeExerciseId]?.name} to plot strength &amp; volume trends.
            </p>
          </div>
        )}
      </section>

      {/* Monthly Training Calendar */}
      <section className="surface-card rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
            <Calendar className="w-4 h-4 text-cyan-400" />
            {monthLabel}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}
              className="w-8 h-8 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCalendarMonth(new Date(year, month + 1, 1))}
              className="w-8 h-8 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-slate-500">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: firstWeekday }).map((_, idx) => (
            <div key={`empty-${idx}`} className="h-9" />
          ))}
          {Array.from({ length: daysInMonth }, (_, idx) => {
            const dayNum = idx + 1;
            const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
            const daySessions = sessionsByDate.get(iso) ?? [];
            const hasWorkout = daySessions.length > 0;
            const isSelected = selectedDateFilter === iso;

            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDateFilter(isSelected ? null : iso)}
                className={`h-9 rounded-xl font-mono-num text-xs font-bold flex flex-col items-center justify-center transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-cyan-500 text-slate-950'
                    : hasWorkout
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                      : 'bg-slate-900/70 text-slate-400 hover:bg-slate-800'
                }`}
              >
                <span>{dayNum}</span>
                {hasWorkout && !isSelected && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-0.5" />
                )}
              </button>
            );
          })}
        </div>

        {selectedDateFilter && (
          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-cyan-300 font-medium">
              Filtered by date: {selectedDateFilter}
            </span>
            <button
              type="button"
              onClick={() => setSelectedDateFilter(null)}
              className="text-slate-400 hover:text-white font-semibold cursor-pointer"
            >
              Show All
            </button>
          </div>
        )}
      </section>

      {/* Session Log List */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1">
          Completed Sessions ({sortedHistory.length})
        </h2>

        {sortedHistory.length === 0 ? (
          <div className="surface-card rounded-2xl p-6 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-300">
              {selectedDateFilter
                ? `No workouts logged on ${selectedDateFilter}.`
                : 'No completed workouts logged yet.'}
            </p>
            <p className="text-xs text-slate-500">
              Start any training day from the Split tab, check off your sets, and tap Finish to build your hypertrophy history.
            </p>
          </div>
        ) : (
          sortedHistory.map((session) => {
            const expanded = expandedSessionId === session.id;
            const confirmingDelete = confirmDeleteId === session.id;
            return (
              <div key={session.id} className="surface-card rounded-2xl overflow-hidden">
                <div className="p-4 flex items-center justify-between gap-2.5">
                  <button
                    type="button"
                    onClick={() => setExpandedSessionId(expanded ? null : session.id)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-extrabold text-white">
                        Day {session.dayIndex} · {session.dayTitle}
                      </span>
                      {session.deloadSession && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-amber-500/15 text-amber-300">
                          Deload
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 font-mono-num mt-0.5">
                      {session.dateISO} · {formatDuration(session.durationSeconds)} ·{' '}
                      {session.completedSets} {session.completedSets === 1 ? 'set' : 'sets'} ·{' '}
                      {formatVolume(session.totalVolumeKg, unit)}
                    </p>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      id={`delete-session-btn-${session.id}`}
                      type="button"
                      onClick={() =>
                        setConfirmDeleteId(confirmingDelete ? null : session.id)
                      }
                      className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                        confirmingDelete
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          : 'bg-slate-800/80 hover:bg-rose-500/15 text-slate-400 hover:text-rose-400'
                      }`}
                      aria-label={`Delete Day ${session.dayIndex} workout`}
                      title="Delete finished workout"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedSessionId(expanded ? null : session.id)}
                      className="w-9 h-9 rounded-xl bg-slate-800/60 hover:bg-slate-700/80 text-slate-400 flex items-center justify-center cursor-pointer"
                      aria-label={expanded ? 'Collapse session' : 'Expand session'}
                    >
                      {expanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {confirmingDelete && (
                  <div className="mx-4 mb-3 rounded-xl bg-rose-500/12 border border-rose-500/30 px-3 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-rose-200">
                      Delete this finished workout?
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        id={`confirm-delete-session-${session.id}`}
                        type="button"
                        onClick={() => {
                          onDeleteSession(session.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-xs font-extrabold text-white cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}

                {expanded && (
                  <div className="px-4 pb-4 pt-1 border-t border-slate-800/80 space-y-2.5">
                    {session.exercises.map((ex) => {
                      const doneSets = ex.sets.filter((s) => s.completed);
                      if (doneSets.length === 0) return null;
                      const def = EXERCISES[ex.exerciseId];
                      return (
                        <div key={ex.slotId} className="rounded-xl surface-inset p-3">
                          <p className="text-xs font-bold text-slate-100 mb-1.5">
                            {def?.name ?? ex.exerciseId}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {doneSets.map((st, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded-md bg-slate-800/90 text-[11px] font-mono-num text-slate-200"
                              >
                                S{idx + 1}:{' '}
                                {st.weightKg && st.weightKg > 0
                                  ? `${kgToDisplay(st.weightKg, unit)}${unit}`
                                  : 'BW'}{' '}
                                × {st.reps ?? 0}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}
