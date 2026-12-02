import { useState } from 'react';
import { format } from 'date-fns';
import {
  Check,
  Plus,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  getSubtaskDayStatus,
  getSubtaskValueForDate,
  getSubtaskVariantName,
} from '../logic/cycle';
import { effectiveDate, parseLocalDate } from '../logic/dates';
import {
  getRevivalSubtaskTargets,
  getRevivalTargetForHabit,
} from '../logic/revival';
import { aggregateLogsByDate, currentStreak } from '../logic/streaks';
import type {
  ActiveRevival,
  AppSettings,
  CycleExercise,
  FreezeUse,
  Habit,
  HabitLog,
  ReviveUse,
} from '../types/habit';
import { CustomLogSheet } from '../components/CustomLogSheet';
import { HabitEditorSheet } from '../components/HabitEditorSheet';
import { ProgressRing } from '../components/ProgressRing';
import { HabitVectorIcon } from '../components/VectorIcons';

interface LogScreenProps {
  habits: Habit[];
  logs: HabitLog[];
  freezeUses: FreezeUse[];
  reviveUses: ReviveUse[];
  settings: AppSettings;
  onLogValue: (
    habit: Habit,
    date: string,
    value: number,
    note?: string,
    subtask?: CycleExercise,
    effort?: number
  ) => Promise<void>;
  onUndoLastLog: (
    habitId: string,
    date: string,
    subtaskId?: string
  ) => Promise<void>;
  onToggleBoolean: (habit: Habit, date: string, isDone: boolean) => Promise<void>;
  onSaveHabit: (
    data: Omit<Habit, 'id' | 'createdAt' | 'freezesAvailable' | 'archived'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteHabit: (id: string) => Promise<void>;
}

export function LogScreen({
  habits,
  logs,
  freezeUses,
  reviveUses,
  settings,
  onLogValue,
  onUndoLastLog,
  onToggleBoolean,
  onSaveHabit,
  onDeleteHabit,
}: LogScreenProps) {
  const todayStr = effectiveDate(new Date(), settings.dayCutoffHour);
  const displayDate = format(parseLocalDate(todayStr), 'EEEE, MMM d');

  const [editorHabit, setEditorHabit] = useState<Habit | null | undefined>(undefined);
  const [customLogTarget, setCustomLogTarget] = useState<{
    habit: Habit;
    subtask?: CycleExercise;
    goalOverride?: number;
  } | null>(null);
  const [pulsingId, setPulsingId] = useState<string | null>(null);

  const activeHabits = habits.filter((h) => !h.archived);

  const triggerPulse = (habitId: string) => {
    setPulsingId(habitId);
    window.setTimeout(() => {
      setPulsingId((prev) => (prev === habitId ? null : prev));
    }, 240);
  };

  return (
    <div className="px-4 pb-28 safe-top max-w-md mx-auto">
      <header className="flex items-center justify-between pt-2 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white leading-none">
            Log Today
          </h1>
          <p className="text-xs text-[#8E8E93] mt-1">{displayDate}</p>
        </div>

        <button
          type="button"
          onClick={() => setEditorHabit(null)}
          aria-label="Add habit"
          className="w-11 h-11 rounded-full bg-indigo-500 text-white flex items-center justify-center shadow-lg shadow-indigo-500/25 active:scale-95 transition-transform"
        >
          <Plus className="w-5 h-5" strokeWidth={2.4} />
        </button>
      </header>

      {activeHabits.length === 0 ? (
        <div className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-6 text-center space-y-4">
          <h2 className="text-base font-semibold text-white">No Active Habits</h2>
          <p className="text-xs text-[#8E8E93]">
            Create a habit or pick a preset from the Streaks tab to start logging.
          </p>
          <button
            type="button"
            onClick={() => setEditorHabit(null)}
            className="w-full h-12 rounded-2xl bg-indigo-500 text-white font-semibold text-sm"
          >
            Create Habit
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {activeHabits.map((habit) => {
            const hasSubtasks = Boolean(habit.cycle && habit.cycle.length > 0);
            const agg = aggregateLogsByDate(logs, habit.id);
            const todayTotal = agg.get(todayStr)?.totalValue ?? 0;
            const { atRisk, todayStatus } = currentStreak(
              habit,
              todayStr,
              logs,
              freezeUses,
              reviveUses
            );

            const activeRevival: ActiveRevival | undefined =
              settings.activeRevivals?.[habit.id]?.targetDate === todayStr
                ? settings.activeRevivals[habit.id]
                : undefined;

            const targetGoal = activeRevival
              ? getRevivalTargetForHabit(habit, activeRevival.cappedDays)
              : habit.currentGoal;

            const subtaskRevivalTargets = activeRevival
              ? getRevivalSubtaskTargets(habit, activeRevival.cappedDays)
              : null;

            const subtasks = habit.cycle ?? [];
            const completedSubtasks = hasSubtasks
              ? subtasks.filter((sub) => {
                  const goal = subtaskRevivalTargets?.[sub.id] ?? sub.currentGoal;
                  const val = getSubtaskValueForDate(logs, habit.id, sub.id, todayStr);
                  return val >= goal;
                }).length
              : 0;

            const progress = hasSubtasks
              ? subtasks.length > 0
                ? completedSubtasks / subtasks.length
                : 0
              : targetGoal > 0
              ? todayTotal / targetGoal
              : 0;

            const quickAmounts =
              habit.type === 'duration'
                ? [habit.step, habit.step * 2]
                : [1, habit.step > 1 ? habit.step : 5];

            return (
              <div
                key={habit.id}
                className={`rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4 transition-transform ${
                  pulsingId === habit.id ? 'animate-pulse-pop' : ''
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => setEditorHabit(habit)}
                    aria-label={`Edit ${habit.name}`}
                    className="shrink-0 active:scale-95 transition-transform"
                  >
                    <ProgressRing
                      progress={progress}
                      color={activeRevival ? '#A78BFA' : habit.color}
                      status={todayStatus}
                      atRisk={atRisk}
                    >
                      <HabitVectorIcon
                        icon={habit.icon}
                        className="w-5 h-5"
                        style={{
                          color:
                            todayStatus === 'minimum_hit'
                              ? '#F59E0B'
                              : activeRevival
                              ? '#A78BFA'
                              : habit.color,
                        }}
                      />
                    </ProgressRing>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditorHabit(habit)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-base font-semibold text-white truncate">
                        {habit.name}
                      </span>
                      {activeRevival && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-500/20 text-violet-300 inline-flex items-center gap-1">
                          <RotateCcw className="w-2.5 h-2.5" />
                          Revival
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-[#8E8E93] tabular-nums">
                      {hasSubtasks
                        ? `${completedSubtasks} / ${subtasks.length} workouts`
                        : habit.type === 'boolean'
                        ? todayTotal >= 1
                          ? 'Completed'
                          : 'Not logged'
                        : `${todayTotal} / ${targetGoal} ${habit.unitLabel}`}
                    </div>
                  </button>
                </div>

                {/* Subtasks or Quick-Log */}
                {hasSubtasks ? (
                  <div className="mt-3.5 pt-3 border-t border-[#2C2C2E] space-y-2.5">
                    {subtasks.map((sub) => {
                      const subVal = getSubtaskValueForDate(
                        logs,
                        habit.id,
                        sub.id,
                        todayStr
                      );
                      const subGoal = subtaskRevivalTargets?.[sub.id] ?? sub.currentGoal;
                      const subStatus = getSubtaskDayStatus(sub, subVal, subGoal);
                      const variant = getSubtaskVariantName(sub, todayStr);
                      const subQuick =
                        sub.unitLabel === 'sec'
                          ? [sub.step, sub.step * 2]
                          : [1, sub.step > 1 ? sub.step : 5];

                      return (
                        <div
                          key={sub.id}
                          className="rounded-2xl bg-[#2C2C2E]/65 border border-[#3A3A3C]/70 p-3 flex items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0 flex items-start gap-2.5">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${
                                subStatus === 'goal_hit'
                                  ? 'bg-emerald-400'
                                  : subStatus === 'minimum_hit'
                                  ? 'bg-amber-400'
                                  : 'bg-[#52525B]'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white">
                                {sub.name}
                              </div>
                              {variant && (
                                <div className="text-xs font-medium text-emerald-400 mt-0.5">
                                  {variant}
                                </div>
                              )}
                              <div className="text-[11px] text-[#8E8E93] tabular-nums mt-0.5">
                                {subVal} / {subGoal} {sub.unitLabel}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {subQuick.map((amt) => (
                              <button
                                key={amt}
                                type="button"
                                onClick={async () => {
                                  triggerPulse(habit.id);
                                  await onLogValue(habit, todayStr, amt, undefined, sub);
                                }}
                                className="h-10 min-w-10 px-2.5 rounded-xl bg-[#1C1C1E] border border-[#3A3A3C] text-white font-semibold text-xs tabular-nums active:scale-95 transition-transform"
                              >
                                +{amt}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                setCustomLogTarget({
                                  habit,
                                  subtask: sub,
                                  goalOverride: subGoal,
                                })
                              }
                              aria-label={`Custom log for ${sub.name}`}
                              className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-500/35 text-indigo-300 flex items-center justify-center active:scale-95 transition-transform"
                            >
                              <SlidersHorizontal className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-3.5 pt-3 border-t border-[#2C2C2E] flex items-center gap-2">
                    {habit.type === 'boolean' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          triggerPulse(habit.id);
                          await onToggleBoolean(habit, todayStr, todayTotal >= 1);
                        }}
                        className={`flex-1 h-11 rounded-2xl font-semibold text-sm flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all ${
                          todayTotal >= 1
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                            : 'bg-indigo-500 text-white'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                        {todayTotal >= 1 ? 'Done Today' : 'Mark Done'}
                      </button>
                    ) : (
                      <>
                        {quickAmounts.map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={async () => {
                              triggerPulse(habit.id);
                              await onLogValue(habit, todayStr, amt);
                            }}
                            className="flex-1 h-11 rounded-2xl bg-[#2C2C2E] border border-[#3A3A3C] text-white font-semibold text-sm tabular-nums active:scale-95 transition-transform"
                          >
                            +{amt}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setCustomLogTarget({
                              habit,
                              goalOverride: targetGoal,
                            })
                          }
                          aria-label={`Custom log for ${habit.name}`}
                          className="h-11 px-3.5 rounded-2xl bg-indigo-500/15 border border-indigo-500/35 text-indigo-300 font-medium text-xs flex items-center gap-1.5 active:scale-95 transition-transform"
                        >
                          <SlidersHorizontal className="w-4 h-4" />
                          Custom
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {editorHabit !== undefined && (
        <HabitEditorSheet
          existing={editorHabit ?? undefined}
          onClose={() => setEditorHabit(undefined)}
          onSave={onSaveHabit}
          onDelete={onDeleteHabit}
        />
      )}

      {customLogTarget && (
        <CustomLogSheet
          habit={
            customLogTarget.subtask
              ? {
                  ...customLogTarget.habit,
                  name: customLogTarget.subtask.name,
                  unitLabel: customLogTarget.subtask.unitLabel,
                  currentGoal:
                    customLogTarget.goalOverride ??
                    customLogTarget.subtask.currentGoal,
                  step: customLogTarget.subtask.step,
                }
              : {
                  ...customLogTarget.habit,
                  currentGoal:
                    customLogTarget.goalOverride ??
                    customLogTarget.habit.currentGoal,
                }
          }
          todayTotal={
            customLogTarget.subtask
              ? getSubtaskValueForDate(
                  logs,
                  customLogTarget.habit.id,
                  customLogTarget.subtask.id,
                  todayStr
                )
              : aggregateLogsByDate(logs, customLogTarget.habit.id).get(todayStr)
                  ?.totalValue ?? 0
          }
          hasLogsToday={logs.some(
            (l) =>
              l.habitId === customLogTarget.habit.id &&
              l.date === todayStr &&
              (!customLogTarget.subtask ||
                l.cycleExerciseId === customLogTarget.subtask.id)
          )}
          onClose={() => setCustomLogTarget(null)}
          onSubmit={async (val, note, effort) => {
            triggerPulse(customLogTarget.habit.id);
            await onLogValue(
              customLogTarget.habit,
              todayStr,
              val,
              note,
              customLogTarget.subtask,
              effort
            );
          }}
          onUndoLastLog={async () => {
            await onUndoLastLog(
              customLogTarget.habit.id,
              todayStr,
              customLogTarget.subtask?.id
            );
          }}
        />
      )}
    </div>
  );
}
