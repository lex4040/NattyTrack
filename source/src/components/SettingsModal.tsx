import {
  Bell,
  Database,
  Download,
  RotateCcw,
  ShieldCheck,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { AppSettings } from '../types/workout';
import { playRestTimerChime, unlockAudio } from '../utils/audio';

interface SettingsModalProps {
  settings: AppSettings;
  historyCount: number;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onExportJson: () => void;
  onImportJson: (jsonText: string) => void;
  onLoadDemoHistory: () => void;
  onResetAllData: () => void;
}

export function SettingsModal({
  settings,
  historyCount,
  onClose,
  onUpdateSettings,
  onExportJson,
  onImportJson,
  onLoadDemoHistory,
  onResetAllData,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        onImportJson(String(reader.result ?? ''));
        setStatusMsg({ type: 'ok', text: 'Backup restored successfully!' });
      } catch (err) {
        setStatusMsg({
          type: 'err',
          text: err instanceof Error ? err.message : 'Could not parse JSON backup.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      id="settings-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#11161E] border border-slate-800 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <h2 id="settings-modal-title" className="text-base font-extrabold text-white">
            Settings &amp; Offline Backup
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Weight Unit */}
          <div className="flex items-center justify-between gap-3 rounded-xl surface-inset p-3.5">
            <div>
              <p className="text-sm font-bold text-white">Weight Units</p>
              <p className="text-xs text-slate-400">Converts all logs &amp; targets seamlessly</p>
            </div>
            <div className="flex rounded-xl bg-slate-900 p-1 border border-slate-800">
              {(['kg', 'lb'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onUpdateSettings({ unit: u })}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold uppercase font-mono-num cursor-pointer ${
                    settings.unit === u
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          {/* Deload Week */}
          <div className="flex items-center justify-between gap-3 rounded-xl surface-inset p-3.5">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <div>
                <p className="text-sm font-bold text-white">Deload Week Mode</p>
                <p className="text-xs text-slate-400">50% sets &amp; -15% weight suggestions</p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.deloadWeek}
              onClick={() => onUpdateSettings({ deloadWeek: !settings.deloadWeek })}
              className={`relative shrink-0 w-12 h-7 rounded-full transition-colors cursor-pointer ${
                settings.deloadWeek ? 'bg-amber-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  settings.deloadWeek ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Rest Timer Chime */}
          <div className="rounded-xl surface-inset p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4 text-cyan-400 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-white">Rest Timer Audio Chime</p>
                  <p className="text-xs text-slate-400">Web Audio alert at 0:00</p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.soundEnabled}
                onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                className={`relative shrink-0 w-12 h-7 rounded-full transition-colors cursor-pointer ${
                  settings.soundEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                    settings.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <button
              id="test-chime-btn"
              type="button"
              onClick={() => {
                unlockAudio();
                playRestTimerChime();
              }}
              className="w-full min-h-[38px] rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-cyan-300 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Test Chime Sound
            </button>
          </div>

          {/* JSON Export / Import */}
          <div className="space-y-2 pt-1">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Offline Data Backup ({historyCount} sessions)
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                id="export-json-btn"
                type="button"
                onClick={() => {
                  onExportJson();
                  setStatusMsg({ type: 'ok', text: 'JSON backup downloaded.' });
                }}
                className="min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4 text-emerald-400" />
                Export JSON
              </button>
              <button
                id="import-json-btn"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-cyan-400" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                onLoadDemoHistory();
                setStatusMsg({
                  type: 'ok',
                  text: 'Loaded 3 weeks of progressive sample workout data.',
                });
              }}
              className="w-full min-h-[42px] rounded-xl bg-cyan-500/12 hover:bg-cyan-500/20 border border-cyan-500/25 text-xs font-bold text-cyan-300 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              Populate 3 Weeks of Sample History
            </button>

            {statusMsg && (
              <p
                className={`text-xs font-semibold px-3 py-2 rounded-lg ${
                  statusMsg.type === 'ok'
                    ? 'bg-emerald-500/12 text-emerald-300 border border-emerald-500/25'
                    : 'bg-rose-500/12 text-rose-300 border border-rose-500/25'
                }`}
              >
                {statusMsg.text}
              </p>
            )}
          </div>

          {/* Danger Zone */}
          <div className="pt-2 border-t border-slate-800/80">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full min-h-[40px] rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-500/10 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset All Local Data
              </button>
            ) : (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 space-y-2">
                <p className="text-xs text-rose-200 font-semibold text-center">
                  Clear all workouts, drafts, and settings?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="min-h-[38px] rounded-lg bg-slate-800 text-xs font-bold text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllData();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="min-h-[38px] rounded-lg bg-rose-500 text-xs font-bold text-white cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
