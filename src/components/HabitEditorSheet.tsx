import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { HABIT_COLOR_OPTIONS, HABIT_PRESETS, type HabitPreset } from '../db/presets';
import type { CycleExercise, Habit, HabitIconId, HabitType } from '../types/habit';
import { HABIT_ICON_IDS, HabitVectorIcon } from './VectorIcons';

interface HabitEditorSheetProps {
  existing?: Habit;
  onClose: () => void;
  onSave: (habit: Omit<Habit, 'id' | 'createdAt' | 'freezesAvailable' | 'archived'>, existingId?: string) => void | Promise<void>;
  onDelete?: (id: string) => void | Promise<void>;
}

export function HabitEditorSheet({
  existing,
  onClose,
  onSave,
  onDelete,
}: HabitEditorSheetProps) {
  const [name, setName] = useState(existing?.name ?? '');
  const [icon, setIcon] = useState<HabitIconId>(existing?.icon ?? 'code');
  const [color, setColor] = useState(existing?.color ?? '#6366F1');
  const [type, setType] = useState<HabitType>(existing?.type ?? 'count');
  const [unitLabel, setUnitLabel] = useState(existing?.unitLabel ?? 'items');
  const [goal, setGoal] = useState(String(existing?.currentGoal ?? 1));
  const [step, setStep] = useState(String(existing?.step ?? 1));
  const [minGoal, setMinGoal] = useState(String(existing?.minGoal ?? 1));
  const [maxGoal, setMaxGoal] = useState(String(existing?.maxGoal ?? 5));
  const [minimumDayValue, setMinimumDayValue] = useState(
    String(existing?.minimumDayValue ?? 1)
  );
  const [hitDaysRequired, setHitDaysRequired] = useState(
    String(existing?.rampUpRule.hitDaysRequired ?? 5)
  );
  const [missDaysTrigger, setMissDaysTrigger] = useState(
    String(existing?.rampDownRule.missDaysTrigger ?? 2)
  );
  const [windowDays, setWindowDays] = useState(
    String(existing?.rampUpRule.windowDays ?? 7)
  );
  const [cycle, setCycle] = useState<CycleExercise[] | undefined>(
    existing?.cycle?.map((ex) => ({
      ...ex,
      rampUpRule: { ...ex.rampUpRule },
      rampDownRule: { ...ex.rampDownRule },
    }))
  );
  const [subtaskDrafts, setSubtaskDrafts] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const ex of existing?.cycle ?? []) {
      map[`${ex.id}:goal`] = String(ex.currentGoal);
      map[`${ex.id}:step`] = String(ex.step);
      map[`${ex.id}:hits`] = String(ex.rampUpRule.hitDaysRequired);
      map[`${ex.id}:ease`] = String(ex.rampDownRule.missDaysTrigger);
      map[`${ex.id}:window`] = String(ex.rampUpRule.windowDays);
    }
    return map;
  });

  const applyPreset = (preset: HabitPreset) => {
    setName(preset.name);
    setIcon(preset.icon);
    setColor(preset.color);
    setType(preset.type);
    setUnitLabel(preset.unitLabel);
    setGoal(String(preset.startGoal));
    setStep(String(preset.step));
    setMinGoal(String(preset.minGoal));
    setMaxGoal(String(preset.maxGoal));
    setMinimumDayValue(String(preset.minimumDayValue));
    setHitDaysRequired(String(preset.rampUpRule.hitDaysRequired));
    setMissDaysTrigger(String(preset.rampDownRule.missDaysTrigger));
    setWindowDays(String(preset.rampUpRule.windowDays));
    if (preset.cycle) {
      setCycle(
        preset.cycle.map((ex) => ({
          ...ex,
          rampUpRule: { ...ex.rampUpRule },
          rampDownRule: { ...ex.rampDownRule },
        }))
      );
      const map: Record<string, string> = {};
      for (const ex of preset.cycle) {
        map[`${ex.id}:goal`] = String(ex.currentGoal);
        map[`${ex.id}:step`] = String(ex.step);
        map[`${ex.id}:hits`] = String(ex.rampUpRule.hitDaysRequired);
        map[`${ex.id}:ease`] = String(ex.rampDownRule.missDaysTrigger);
        map[`${ex.id}:window`] = String(ex.rampUpRule.windowDays);
      }
      setSubtaskDrafts(map);
    } else {
      setCycle(undefined);
      setSubtaskDrafts({});
    }
  };

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSubmit = async () => {
    const trimmedName = name.trim();
    if (!trimmedName || saving) return;

    const isBool = type === 'boolean';
    const parsedGoal = isBool ? 1 : Math.max(1, Number(goal) || 1);
    const parsedMin = isBool ? 1 : Math.max(1, Number(minGoal) || 1);
    const parsedMax = isBool ? 1 : Math.max(parsedGoal, Number(maxGoal) || parsedGoal);
    const parsedStep = isBool ? 0 : Math.max(1, Number(step) || 1);
    const parsedMinDay = isBool
      ? 1
      : Math.max(0, Math.min(parsedGoal, Number(minimumDayValue) || 1));
    const parsedWindow = Math.max(3, Number(windowDays) || 7);

    setSaving(true);
    setSaveError(null);
    try {
      const normalizedCycle = cycle?.map((ex) => {
        const nextGoal = Math.max(1, Number(subtaskDrafts[`${ex.id}:goal`]) || ex.currentGoal || 1);
        const nextStep = Math.max(1, Number(subtaskDrafts[`${ex.id}:step`]) || ex.step || 1);
        const nextHits = Math.max(1, Number(subtaskDrafts[`${ex.id}:hits`]) || ex.rampUpRule.hitDaysRequired || 5);
        const nextEase = Math.max(1, Number(subtaskDrafts[`${ex.id}:ease`]) || ex.rampDownRule.missDaysTrigger || 2);
        const nextWin = Math.max(3, Number(subtaskDrafts[`${ex.id}:window`]) || ex.rampUpRule.windowDays || 7);
        return {
          ...ex,
          currentGoal: nextGoal,
          step: nextStep,
          rampUpRule: { hitDaysRequired: nextHits, windowDays: nextWin },
          rampDownRule: { missDaysTrigger: nextEase, windowDays: nextWin },
        };
      });

      await onSave(
        {
          name: trimmedName,
          icon,
          color,
          type,
          unitLabel: isBool ? 'done' : unitLabel.trim() || 'units',
          startGoal: existing ? existing.startGoal : parsedGoal,
          currentGoal: normalizedCycle ? normalizedCycle[existing?.cycleIndex ?? 0]?.currentGoal ?? parsedGoal : parsedGoal,
          step: parsedStep,
          minGoal: parsedMin,
          maxGoal: parsedMax,
          minimumDayValue: parsedMinDay,
          rampUpRule: {
            hitDaysRequired: Math.max(1, Number(hitDaysRequired) || 5),
            windowDays: parsedWindow,
          },
          rampDownRule: {
            missDaysTrigger: Math.max(1, Number(missDaysTrigger) || 2),
            windowDays: parsedWindow,
          },
          cycle: normalizedCycle,
          cycleIndex: normalizedCycle ? existing?.cycleIndex ?? 0 : undefined,
          cycleCompletions: normalizedCycle ? existing?.cycleCompletions ?? 0 : undefined,
        },
        existing?.id
      );
      onClose();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save habit.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-t-3xl bg-[#1C1C1E] border-t border-[#3A3A3C] animate-sheet-up">
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-[#2C2C2E]">
          <h2 className="text-lg font-semibold text-white">
            {existing ? 'Edit Habit' : 'New Habit'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 rounded-full bg-[#2C2C2E] flex items-center justify-center text-[#8E8E93] active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {!existing && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-[#8E8E93] mb-2">
                Quick Presets
              </p>
              <div className="grid grid-cols-3 gap-2">
                {HABIT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="min-h-11 p-2.5 rounded-2xl bg-[#2C2C2E] border border-[#3A3A3C] text-left active:scale-95 transition-transform"
                  >
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center mb-1.5"
                      style={{ backgroundColor: `${preset.color}22`, color: preset.color }}
                    >
                      <HabitVectorIcon icon={preset.icon} className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-semibold text-white truncate">
                      {preset.label}
                    </div>
                    <div className="text-[11px] text-[#8E8E93] truncate">
                      {preset.startGoal} {preset.unitLabel}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#8E8E93] mb-1.5">
              Habit Name
            </label>
            <input
              type="text"
              placeholder="e.g. DSA Practice"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white placeholder:text-[#8E8E93]/60 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8E8E93] mb-2">
              Vector Icon
            </label>
            <div className="grid grid-cols-6 gap-2">
              {HABIT_ICON_IDS.map((id) => {
                const selected = icon === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setIcon(id)}
                    aria-label={id}
                    className={`h-11 rounded-xl flex items-center justify-center border transition-all ${
                      selected
                        ? 'border-indigo-500 bg-indigo-500/20 text-white'
                        : 'border-[#3A3A3C] bg-[#2C2C2E] text-[#8E8E93]'
                    }`}
                  >
                    <HabitVectorIcon icon={id} className="w-5 h-5" />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8E8E93] mb-2">
              Accent Color
            </label>
            <div className="flex items-center gap-3">
              {HABIT_COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setColor(opt.value)}
                  aria-label={opt.name}
                  className={`w-11 h-11 rounded-full flex items-center justify-center transition-transform ${
                    color === opt.value ? 'ring-2 ring-white ring-offset-2 ring-offset-[#1C1C1E] scale-105' : ''
                  }`}
                  style={{ backgroundColor: opt.value }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#8E8E93] mb-1.5">
                Type
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as HabitType)}
                className="w-full h-12 px-3 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white focus:outline-none focus:border-indigo-500"
              >
                <option value="count">Count</option>
                <option value="duration">Duration</option>
                <option value="boolean">Boolean (Yes/No)</option>
              </select>
            </div>

            {type !== 'boolean' && (
              <div>
                <label className="block text-xs font-medium text-[#8E8E93] mb-1.5">
                  Unit Label
                </label>
                <input
                  type="text"
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
            )}
          </div>

          {type !== 'boolean' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#8E8E93] mb-1.5">
                    {existing ? 'Current Goal' : 'Start Goal'}
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    className="w-full h-12 px-4 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white tabular-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#8E8E93] mb-1.5">
                    Minimum to Keep Streak
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={minimumDayValue}
                    onChange={(e) => setMinimumDayValue(e.target.value)}
                    className="w-full h-12 px-4 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white tabular-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-[#8E8E93] mb-1.5">
                    Step
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={step}
                    onChange={(e) => setStep(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white tabular-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#8E8E93] mb-1.5">
                    Min Goal
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={minGoal}
                    onChange={(e) => setMinGoal(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white tabular-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#8E8E93] mb-1.5">
                    Max Goal
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={maxGoal}
                    onChange={(e) => setMaxGoal(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white tabular-nums focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </>
          )}

          {cycle && cycle.length > 0 && (
            <div className="rounded-2xl bg-[#2C2C2E]/60 border border-[#3A3A3C] p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-white">
                  Daily Subtasks ({cycle.length})
                </p>
                <span className="text-[11px] text-emerald-400">
                  Individual adaptive rules
                </span>
              </div>
              <div className="space-y-3">
                {cycle.map((ex, idx) => (
                  <div
                    key={ex.id}
                    className="rounded-xl bg-[#1C1C1E] border border-[#2C2C2E] p-3 text-xs space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-white truncate">
                          {idx + 1}. {ex.name}
                        </div>
                        {ex.variants && ex.variants.length > 0 && (
                          <div className="text-[10px] text-emerald-400/90 truncate">
                            Daily rotation: {ex.variants.join(', ')}
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] text-[#8E8E93] shrink-0">
                        {ex.unitLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5">
                      {(
                        [
                          { key: 'goal', label: 'Goal' },
                          { key: 'step', label: 'Step' },
                          { key: 'hits', label: 'Hits' },
                          { key: 'ease', label: 'Ease' },
                          { key: 'window', label: 'Win' },
                        ] as const
                      ).map((field) => (
                        <div key={field.key}>
                          <label className="block text-[10px] text-[#8E8E93] mb-1">
                            {field.label}
                          </label>
                          <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            value={subtaskDrafts[`${ex.id}:${field.key}`] ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value;
                              setSubtaskDrafts((prev) => ({
                                ...prev,
                                [`${ex.id}:${field.key}`]: raw,
                              }));
                            }}
                            className="w-full h-9 px-1.5 rounded-lg bg-[#2C2C2E] border border-[#3A3A3C] text-white text-center tabular-nums text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-2xl bg-[#2C2C2E]/60 border border-[#3A3A3C] p-3.5 space-y-3">
            <p className="text-xs font-medium text-white">Adaptive Goal Rules</p>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] text-[#8E8E93] mb-1">
                  Hits to Ramp Up
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={hitDaysRequired}
                  onChange={(e) => setHitDaysRequired(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white tabular-nums focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8E8E93] mb-1">
                  Misses to Ease
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={missDaysTrigger}
                  onChange={(e) => setMissDaysTrigger(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white tabular-nums focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#8E8E93] mb-1">
                  Window (days)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="3"
                  value={windowDays}
                  onChange={(e) => setWindowDays(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-[#2C2C2E] border border-[#3A3A3C] text-white tabular-nums focus:outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-4 border-t border-[#2C2C2E] space-y-2 safe-bottom">
          {saveError && (
            <p className="text-xs text-rose-400 text-center">{saveError}</p>
          )}
          <div className="flex gap-2.5">
            {existing && onDelete && (
              <button
                type="button"
                onClick={async () => {
                  await onDelete(existing.id);
                  onClose();
                }}
                aria-label="Delete habit"
                className="w-12 h-12 rounded-2xl bg-[#2C2C2E] border border-[#3A3A3C] text-rose-400 flex items-center justify-center active:scale-95"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!name.trim() || saving}
              className="flex-1 h-12 rounded-2xl bg-indigo-500 disabled:opacity-40 text-white font-semibold text-base active:scale-[0.98] transition-transform"
            >
              {saving ? 'Saving...' : existing ? 'Save Changes' : 'Create Habit'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
