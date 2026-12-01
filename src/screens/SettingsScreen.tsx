import { useRef, useState, type ChangeEvent } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronUp,
  Download,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { clearAllData, exportAllData, importAllData } from '../db/backup';
import { db } from '../db/database';
import { formatLocalDate } from '../logic/dates';
import type { AppSettings } from '../types/habit';

interface SettingsScreenProps {
  settings: AppSettings;
}

export function SettingsScreen({ settings }: SettingsScreenProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showReminders, setShowReminders] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const updateSettings = async (patch: Partial<AppSettings>) => {
    await db.settings.update('default', patch);
  };

  const handleExport = async () => {
    try {
      const backup = await exportAllData();
      const json = JSON.stringify(backup, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `istreak-backup-${formatLocalDate(new Date())}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setStatusMessage({
        type: 'success',
        text: `Exported ${backup.habits.length} habits and ${backup.logs.length} logs.`,
      });
    } catch {
      setStatusMessage({ type: 'error', text: 'Failed to export backup.' });
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importAllData(text);
      setStatusMessage({
        type: 'success',
        text: `Restored ${res.habitsCount} habits and ${res.logsCount} logs.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Invalid JSON backup file.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleClearData = async () => {
    await clearAllData();
    setConfirmClear(false);
    setStatusMessage({ type: 'success', text: 'All local data cleared.' });
  };

  return (
    <div className="px-4 pb-28 safe-top max-w-md mx-auto">
      <header className="pt-2 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-white">Settings</h1>
        <p className="text-xs text-[#8E8E93] mt-0.5">
          Obsidian Indigo · Offline IndexedDB Storage
        </p>
      </header>

      {statusMessage && (
        <div
          className={`mb-4 rounded-2xl p-3.5 text-xs font-medium border ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
              : 'bg-rose-500/15 border-rose-500/35 text-rose-300'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      <div className="space-y-4">
        {/* Preferences */}
        <section className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] divide-y divide-[#2C2C2E]">
          <div className="p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-white">Day Cutoff Hour</div>
              <div className="text-xs text-[#8E8E93]">
                Logs before {settings.dayCutoffHour}:00 AM count as yesterday
              </div>
            </div>
            <select
              value={settings.dayCutoffHour}
              onChange={(e) =>
                void updateSettings({ dayCutoffHour: Number(e.target.value) })
              }
              className="h-11 px-3 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white text-sm tabular-nums"
            >
              {[0, 1, 2, 3, 4, 5, 6].map((h) => (
                <option key={h} value={h}>
                  {h === 0 ? '12:00 AM' : `${h}:00 AM`}
                </option>
              ))}
            </select>
          </div>

          <div className="p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-white">Week Starts On</div>
              <div className="text-xs text-[#8E8E93]">Used in 12-week heatmaps</div>
            </div>
            <div className="inline-flex rounded-xl bg-[#2C2C2E] p-0.5 border border-[#3A3A3C]">
              {(
                [
                  { label: 'Mon', value: 1 },
                  { label: 'Sun', value: 0 },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void updateSettings({ weekStartsOn: opt.value })}
                  className={`h-9 px-3 rounded-lg text-xs font-medium ${
                    settings.weekStartsOn === opt.value
                      ? 'bg-indigo-500 text-white'
                      : 'text-[#8E8E93]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <div>
                <div className="text-sm font-semibold text-white">AI Insights</div>
                <div className="text-xs text-[#8E8E93]">
                  Send summarized stats only
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.aiEnabled}
              onClick={() => void updateSettings({ aiEnabled: !settings.aiEnabled })}
              className={`w-12 h-7 rounded-full p-0.5 transition-colors ${
                settings.aiEnabled ? 'bg-indigo-500' : 'bg-[#3A3A3C]'
              }`}
            >
              <div
                className={`w-6 h-6 rounded-full bg-white transition-transform ${
                  settings.aiEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </section>

        {/* iOS Reminders Guide */}
        <section className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowReminders((v) => !v)}
            className="w-full p-4 flex items-center justify-between text-left min-h-14"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">
                  iPhone Daily Reminders
                </div>
                <div className="text-xs text-[#8E8E93]">
                  Set up via iOS Shortcuts Automation
                </div>
              </div>
            </div>
            {showReminders ? (
              <ChevronUp className="w-4 h-4 text-[#8E8E93]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#8E8E93]" />
            )}
          </button>

          {showReminders && (
            <div className="px-4 pb-4 pt-1 border-t border-[#2C2C2E] text-xs text-[#8E8E93] space-y-2 leading-relaxed">
              <p className="text-white font-medium">
                No push server needed — native iOS automation:
              </p>
              <ol className="list-decimal list-inside space-y-1.5">
                <li>Open the Apple <strong className="text-white">Shortcuts</strong> app on your iPhone.</li>
                <li>Tap the <strong className="text-white">Automation</strong> tab → <strong className="text-white">+</strong> → <strong className="text-white">Time of Day</strong>.</li>
                <li>Pick your evening check-in time (e.g. 9:00 PM) and set Repeat to <strong className="text-white">Daily</strong>.</li>
                <li>Choose <strong className="text-white">Run After Confirmation</strong> or <strong className="text-white">Notify When Run</strong>.</li>
                <li>Add action: <strong className="text-white">Open URLs</strong> (or <strong className="text-white">Show Notification</strong>) pointing to iStreak.</li>
              </ol>
            </div>
          )}
        </section>

        {/* Data Backup & Reset */}
        <section className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4 space-y-2.5">
          <div className="text-xs font-medium uppercase tracking-wider text-[#8E8E93] mb-1">
            Data Backup
          </div>

          <button
            type="button"
            onClick={handleExport}
            className="w-full h-12 rounded-2xl bg-[#2C2C2E] border border-[#3A3A3C] text-white font-medium text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            <Download className="w-4 h-4 text-indigo-400" />
            Export JSON Backup
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full h-12 rounded-2xl bg-[#2C2C2E] border border-[#3A3A3C] text-white font-medium text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            <Upload className="w-4 h-4 text-sky-400" />
            Import JSON Backup
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="w-full h-12 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 font-medium text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <Trash2 className="w-4 h-4" />
              Clear All Local Data
            </button>
          ) : (
            <div className="rounded-2xl bg-rose-500/15 border border-rose-500/40 p-3 space-y-2.5">
              <p className="text-xs text-rose-200 font-medium text-center">
                This permanently deletes all habits, logs, and history.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="h-11 rounded-xl bg-[#2C2C2E] text-white text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleClearData}
                  className="h-11 rounded-xl bg-rose-500 text-white text-xs font-semibold"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
