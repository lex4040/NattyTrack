import { Calculator, X } from 'lucide-react';
import { useState } from 'react';
import type { WeightUnit } from '../types/workout';

interface PlateCalculatorModalProps {
  unit: WeightUnit;
  onClose: () => void;
}

const KG_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
const LB_PLATES = [45, 35, 25, 10, 5, 2.5];

function computePlatesPerSide(target: number, barWeight: number, available: number[]) {
  const perSide = Math.max(0, (target - barWeight) / 2);
  let remaining = perSide;
  const plates: { weight: number; count: number }[] = [];

  for (const plate of available) {
    const count = Math.floor((remaining + 0.0001) / plate);
    if (count > 0) {
      plates.push({ weight: plate, count });
      remaining = Math.max(0, Math.round((remaining - count * plate) * 100) / 100);
    }
  }

  const achieved = barWeight + plates.reduce((s, p) => s + p.weight * p.count * 2, 0);
  return { perSide, plates, remainder: remaining, achieved };
}

export function PlateCalculatorModal({ unit, onClose }: PlateCalculatorModalProps) {
  const barPresets = unit === 'kg' ? [20, 15, 10] : [45, 35, 25];
  const [barWeight, setBarWeight] = useState<number>(barPresets[0]);
  const [targetWeight, setTargetWeight] = useState<string>(unit === 'kg' ? '60' : '135');

  const numericTarget = Math.max(0, Number(targetWeight) || 0);
  const available = unit === 'kg' ? KG_PLATES : LB_PLATES;
  const { perSide, plates, remainder, achieved } = computePlatesPerSide(
    numericTarget,
    barWeight,
    available
  );

  return (
    <div
      id="plate-calc-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="plate-calc-title"
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#11161E] border border-slate-800 shadow-2xl safe-pb"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-cyan-400" />
            <h2 id="plate-calc-title" className="text-base font-extrabold text-white">
              Barbell Plate Calculator
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
            aria-label="Close plate calculator"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="plate-target-input"
                className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5"
              >
                Total Weight ({unit})
              </label>
              <input
                id="plate-target-input"
                type="number"
                inputMode="decimal"
                enterKeyHint="done"
                value={targetWeight}
                onChange={(e) => setTargetWeight(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D1117] border border-slate-700/80 focus:border-emerald-500 focus:outline-none font-mono-num text-base font-bold text-white"
              />
            </div>

            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Bar Weight ({unit})
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {barPresets.map((bw) => (
                  <button
                    key={bw}
                    type="button"
                    onClick={() => setBarWeight(bw)}
                    className={`min-h-[44px] rounded-xl font-mono-num text-xs font-bold border cursor-pointer ${
                      barWeight === bw
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-[#0D1117] border-slate-800 text-slate-400'
                    }`}
                  >
                    {bw}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl surface-inset p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-semibold">Load Per Side</span>
              <span className="font-mono-num font-extrabold text-cyan-300">
                {Math.round(perSide * 100) / 100} {unit} / side
              </span>
            </div>

            {numericTarget <= barWeight ? (
              <p className="text-xs text-slate-400 text-center py-2">
                Empty bar ({barWeight} {unit}) — no plates needed.
              </p>
            ) : plates.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {plates.map((p) => (
                  <div
                    key={p.weight}
                    className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 font-mono-num flex items-center gap-1.5"
                  >
                    <span className="text-sm font-extrabold text-emerald-300">
                      {p.weight} {unit}
                    </span>
                    <span className="text-xs font-bold text-slate-300">× {p.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 text-center py-2">
                Below smallest plate increment.
              </p>
            )}

            {remainder > 0 && (
              <p className="text-[11px] text-amber-300 font-mono-num">
                Closest achievable: {achieved} {unit} ({remainder} {unit}/side under target)
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
