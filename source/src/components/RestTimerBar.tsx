import { Bell, Minus, Pause, Play, Plus, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { playRestTimerChime, unlockAudio } from '../utils/audio';
import { formatDuration } from '../utils/progression';

export interface RestTimerState {
  active: boolean;
  running: boolean;
  finished: boolean;
  remainingSeconds: number;
  totalSeconds: number;
  endsAt: number | null; // wall-clock epoch ms so iOS screen-lock never causes drift
  exerciseName: string;
}

interface RestTimerBarProps {
  timer: RestTimerState;
  soundEnabled: boolean;
  onAdjust: (deltaSeconds: number) => void;
  onTogglePause: () => void;
  onSkip: () => void;
  onToggleSound: () => void;
}

export function RestTimerBar({
  timer,
  soundEnabled,
  onAdjust,
  onTogglePause,
  onSkip,
  onToggleSound,
}: RestTimerBarProps) {
  if (!timer.active) return null;

  const progress =
    timer.totalSeconds > 0
      ? Math.max(0, Math.min(100, ((timer.totalSeconds - timer.remainingSeconds) / timer.totalSeconds) * 100))
      : 100;

  return (
    <div
      id="rest-timer-bar"
      className="fixed left-0 right-0 bottom-[calc(70px+env(safe-area-inset-bottom))] sm:bottom-5 z-40 px-3 sm:px-4 pointer-events-none"
    >
      <div
        className={`max-w-2xl mx-auto pointer-events-auto rounded-2xl bg-[#121822]/96 backdrop-blur-md border shadow-[0_14px_40px_rgba(0,0,0,0.75)] overflow-hidden transition-colors ${
          timer.finished ? 'border-emerald-400/70' : 'border-slate-700/80'
        }`}
      >
        {/* Progress bar */}
        <div className="h-1.5 w-full bg-slate-800/90">
          <div
            className={`h-full transition-all duration-300 ${
              timer.finished
                ? 'bg-emerald-400'
                : timer.running
                  ? 'bg-gradient-to-r from-emerald-500 to-cyan-400'
                  : 'bg-amber-400'
            }`}
            style={{ width: `${timer.finished ? 100 : progress}%` }}
          />
        </div>

        <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Countdown & Exercise label */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              id="rest-timer-bell-test-btn"
              type="button"
              onClick={() => {
                unlockAudio();
                playRestTimerChime();
              }}
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition-transform ${
                timer.finished
                  ? 'bg-emerald-500/25 text-emerald-300 animate-pulse-soft'
                  : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300'
              }`}
              aria-label="Ring rest bell"
              title="Tap to test bell sound"
            >
              <Bell className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  id="rest-timer-countdown"
                  className={`text-2xl font-bold font-mono-num leading-none tracking-tight ${
                    timer.finished
                      ? 'text-emerald-400'
                      : timer.running
                        ? 'text-white'
                        : 'text-amber-300'
                  }`}
                >
                  {formatDuration(timer.remainingSeconds)}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">
                  {timer.finished ? 'Ready!' : timer.running ? 'Rest' : 'Paused'}
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate mt-1">{timer.exerciseName}</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1.5">
            <button
              id="rest-timer-minus-btn"
              type="button"
              onClick={() => {
                unlockAudio();
                onAdjust(-15);
              }}
              className="min-h-[40px] px-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-bold font-mono-num flex items-center gap-0.5 transition-colors cursor-pointer"
              aria-label="Subtract 15 seconds"
            >
              <Minus className="w-3.5 h-3.5" />
              15s
            </button>
            <button
              id="rest-timer-plus-btn"
              type="button"
              onClick={() => {
                unlockAudio();
                onAdjust(15);
              }}
              className="min-h-[40px] px-2.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 text-xs font-bold font-mono-num flex items-center gap-0.5 transition-colors cursor-pointer"
              aria-label="Add 15 seconds"
            >
              <Plus className="w-3.5 h-3.5" />
              15s
            </button>

            {!timer.finished && (
              <button
                id="rest-timer-pause-btn"
                type="button"
                onClick={() => {
                  unlockAudio();
                  onTogglePause();
                }}
                className="min-h-[40px] w-10 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 flex items-center justify-center transition-colors cursor-pointer"
                aria-label={timer.running ? 'Pause rest timer' : 'Resume rest timer'}
              >
                {timer.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
            )}

            <button
              id="rest-timer-sound-btn"
              type="button"
              onClick={() => {
                unlockAudio();
                onToggleSound();
              }}
              className="min-h-[40px] w-9 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition-colors cursor-pointer"
              aria-label={soundEnabled ? 'Mute chime' : 'Enable chime'}
              title={soundEnabled ? 'Chime On' : 'Chime Muted'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-cyan-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
            </button>

            <button
              id="rest-timer-skip-btn"
              type="button"
              onClick={onSkip}
              className="min-h-[40px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
              {timer.finished ? 'Dismiss' : 'Skip'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
