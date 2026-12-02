import { useState } from 'react';
import { X, RotateCcw } from 'lucide-react';
import type { Habit } from '../types/habit';

interface CustomLogSheetProps {
  habit: Habit;
  todayTotal: number;
  onClose: () => void;
  onSubmit: (value: number, note?: string, effort?: number) => void;
  onUndoLastLog?: () => void;
  hasLogsToday: boolean;
}

export function CustomLogSheet({
  habit,
  todayTotal,
  onClose,
  onSubmit,
  onUndoLastLog,
  hasLogsToday,
}: CustomLogSheetProps) {
  const [amount, setAmount] = useState(String(habit.step));
  const [note, setNote] = useState('');
  const [effort, setEffort] = useState<number | undefined>(undefined);

  const quickPresets =
    habit.type === 'duration'
      ? [5, 10, 15, 30, 45, 60]
      : [1, 2, 5, 10, 15, 25];

  const handleSave = () => {
    const parsed = Number(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onSubmit(parsed, note.trim() || undefined, effort);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-t-3xl bg-[#1C1C1E] border-t border-[#3A3A3C] p-5 safe-bottom animate-sheet-up">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-white">Log {habit.name}</h3>
            <p className="text-xs text-[#8E8E93] tabular-nums">
              Today: {todayTotal} / {habit.currentGoal} {habit.unitLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 rounded-full bg-[#2C2C2E] flex items-center justify-center text-[#8E8E93] active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-4">
          {quickPresets.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setAmount(String(val))}
              className={`h-11 rounded-xl font-medium text-sm tabular-nums transition-colors ${
                Number(amount) === val
                  ? 'bg-indigo-500 text-white'
                  : 'bg-[#2C2C2E] text-white/90 border border-[#3A3A3C]'
              }`}
            >
              +{val} {habit.unitLabel}
            </button>
          ))}
        </div>

        <div className="space-y-3 mb-5">
          <div>
            <label className="block text-xs font-medium text-[#8E8E93] mb-1.5">
              Custom amount ({habit.unitLabel})
            </label>
            <input
              type="number"
              inputMode="decimal"
              min="0.1"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white text-base tabular-nums focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8E8E93] mb-1.5">
              Effort (optional, 1 easy – 5 max)
            </label>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setEffort((prev) => (prev === lvl ? undefined : lvl))}
                  className={`h-10 rounded-xl font-semibold text-sm tabular-nums border transition-colors ${
                    effort === lvl
                      ? 'bg-indigo-500 border-indigo-400 text-white'
                      : 'bg-[#2C2C2E] border-[#3A3A3C] text-[#8E8E93]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8E8E93] mb-1.5">
              Optional note
            </label>
            <input
              type="text"
              placeholder="e.g. Two pointers + sliding window"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white text-base placeholder:text-[#8E8E93]/60 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="flex gap-2.5">
          {hasLogsToday && onUndoLastLog && (
            <button
              type="button"
              onClick={() => {
                onUndoLastLog();
                onClose();
              }}
              className="h-12 px-4 rounded-2xl bg-[#2C2C2E] border border-[#3A3A3C] text-rose-400 font-medium text-sm flex items-center gap-1.5 active:scale-95"
            >
              <RotateCcw className="w-4 h-4" />
              Undo last
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 h-12 rounded-2xl bg-indigo-500 text-white font-semibold text-base active:scale-[0.98] transition-transform"
          >
            Add +{amount || 0} {habit.unitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
