import { useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  Check,
  Flame,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Snowflake,
  ChevronRight,
  X,
} from 'lucide-react';
import { format } from 'date-fns';
import { HABIT_PRESETS, type HabitPreset } from '../db/presets';
import {
  getSubtaskDayStatus,
  getSubtaskValueForDate,
  getSubtaskVariantName,
} from '../logic/cycle';
import { effectiveDate, parseLocalDate } from '../logic/dates';
import {
  computeAchievements,
  computeLevelInfo,
  computeTotalXp,
} from '../logic/gamification';
import type { GoalAdjustmentNotification } from '../logic/rollover';
import { aggregateLogsByDate, currentStreak } from '../logic/streaks';
import type {
  CycleExercise,
  FreezeUse,
  GoalHistoryEntry,
  Habit,
  HabitLog,
} from '../types/habit';
import { AchievementsSheet } from '../components/AchievementsSheet';
import { CustomLogSheet } from '../components/CustomLogSheet';
import { HabitEditorSheet } from '../components/HabitEditorSheet';
import { ProgressRing } from '../components/ProgressRing';
import {
  HabitVectorIcon,
  IStreakMark,
  LevelBadgeVector,
} from '../components/VectorIcons';

interface TodayScreenProps {
  habits: Habit[];
  logs: HabitLog[];
  freezeUses: FreezeUse[];
  goalHistory: GoalHistoryEntry[];
  cutoffHour: number;
  goalNotifications: GoalAdjustmentNotification[];
  milestoneBanner: { habitName: string; streak: number } | null;
  onSelectHabit: (habitId: string) => void;
  onUndoGoalChange: (notification: GoalAdjustmentNotification) => Promise<void>;
  onDismissGoalNotification: (id: string) => void;
  onDismissMilestone: () => void;
  onLogValue: (
    habit: Habit,
    date: string,
    value: number,
    note?: string,
    subtask?: CycleExercise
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

export function TodayScreen({
  habits,
  logs,
  freezeUses,
  goalHistory,
  cutoffHour,
  goalNotifications,
  milestoneBanner,
  onSelectHabit,
  onUndoGoalChange,
  onDismissGoalNotification,
  onDismissMilestone,
  onLogValue,
  onUndoLastLog,
  onToggleBoolean,
  onSaveHabit,
  onDeleteHabit,
}: TodayScreenProps) {
  const todayStr = effectiveDate(new Date(), cutoffHour);
  const displayDate = format(parseLocalDate(todayStr), 'EEEE, MMM d');

  const [editorHabit, setEditorHabit] = useState<Habit | null | undefined>(undefined);
  const [customLogTarget, setCustomLogTarget] = useState<{
    habit: Habit;
    subtask?: CycleExercise;
  } | null>(null);
  const [showAchievements, setShowAchievements] = useState(false);
  const [pulsingId, setPulsingId] = useState<string | null>(null);

  const activeHabits = habits.filter((h) => !h.archived);

  const xp = computeTotalXp(activeHabits, logs, freezeUses, goalHistory, todayStr);
  const levelInfo = computeLevelInfo(xp);
  const achievements = computeAchievements(
    activeHabits,
    logs,
    freezeUses,
    goalHistory,
    todayStr
  );

  const triggerPulse = (habitId: string) => {
    setPulsingId(habitId);
    window.setTimeout(() => {
      setPulsingId((prev) => (prev === habitId ? null : prev));
    }, 240);
  };

  const handleQuickPresetCreate = async (preset: HabitPreset) => {
    await onSaveHabit({
      name: preset.name,
      icon: preset.icon,
      color: preset.color,
      type: preset.type,
      unitLabel: preset.unitLabel,
      startGoal: preset.startGoal,
      currentGoal: preset.startGoal,
      step: preset.step,
      minGoal: preset.minGoal,
      maxGoal: preset.maxGoal,
      minimumDayValue: preset.minimumDayValue,
      rampUpRule: preset.rampUpRule,
      rampDownRule: preset.rampDownRule,
      cycle: preset.cycle?.map((ex) => ({
        ...ex,
        rampUpRule: { ...ex.rampUpRule },
        rampDownRule: { ...ex.rampDownRule },
      })),
    });
  };

  return (
    <div className="px-4 pb-28 safe-top max-w-md mx-auto">
      {/* Top Bar */}
      <header className="flex items-center justify-between pt-2 pb-4">
        <div className="flex items-center gap-2.5">
          <IStreakMark className="w-8 h-8" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white leading-none">
              iStreak
            </h1>
            <p className="text-xs text-[#8E8E93] mt-1">{displayDate}</p>
          </div>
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

      {/* Level & XP Bar */}
      <button
        type="button"
        onClick={() => setShowAchievements(true)}
        className="w-full mb-4 rounded-2xl bg-[#1C1C1E] border border-[#2C2C2E] p-3.5 flex items-center gap-3.5 text-left active:scale-[0.99] transition-transform"
      >
        <LevelBadgeVector tierId={levelInfo.tierId} className="w-11 h-11 shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white">
              Lv. {levelInfo.level} · {levelInfo.title}
            </span>
            <span className="text-xs font-medium text-indigo-400 tabular-nums">
              {levelInfo.xp} XP
            </span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-[#2C2C2E] overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all duration-300"
              style={{ width: `${Math.round(levelInfo.progress * 100)}%` }}
            />
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-[#8E8E93] shrink-0" />
      </button>

      {/* Non-blocking Milestone Celebration */}
      {milestoneBanner && (
        <div className="mb-4 rounded-2xl bg-indigo-500/15 border border-indigo-500/40 p-3.5 flex items-center justify-between gap-3 animate-pulse-pop">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/25 flex items-center justify-center text-indigo-300 shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">
                {milestoneBanner.streak}-Day Streak Milestone
              </p>
              <p className="text-xs text-indigo-200/80 truncate">
                {milestoneBanner.habitName} is locked in.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissMilestone}
            aria-label="Dismiss milestone"
            className="w-9 h-9 rounded-full flex items-center justify-center text-indigo-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Adaptive Goal Adjustment Notifications */}
      {goalNotifications.length > 0 && (
        <div className="space-y-2 mb-4">
          {goalNotifications.map((notif) => {
            const isUp = notif.historyEntry.reason === 'ramp_up';
            return (
              <div
                key={notif.historyEntry.id}
                className="rounded-2xl bg-[#1C1C1E] border border-[#3A3A3C] p-3.5 flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isUp
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-amber-500/15 text-amber-400'
                    }`}
                  >
                    {isUp ? (
                      <ArrowUpRight className="w-4 h-4" />
                    ) : (
                      <ArrowDownRight className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {notif.habitName}: {isUp ? 'Goal raised' : 'Goal eased'} to{' '}
                      {notif.historyEntry.newGoal} {notif.unitLabel}/day
                    </p>
                    <p className="text-[11px] text-[#8E8E93]">
                      {isUp ? 'Nice consistency!' : 'Keeping momentum sustainable.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onUndoGoalChange(notif)}
                    className="h-9 px-2.5 rounded-xl bg-[#2C2C2E] text-xs font-medium text-indigo-300 flex items-center gap-1 active:scale-95"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissGoalNotification(notif.historyEntry.id)}
                    aria-label="Dismiss"
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-[#8E8E93]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Empty State */}
      {activeHabits.length === 0 ? (
        <div className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-6 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mx-auto">
            <IStreakMark className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Start Your First Streak</h2>
            <p className="text-sm text-[#8E8E93] mt-1">
              Pick a preset below or build a custom adaptive habit.
            </p>
          </div>

          <div className="space-y-2 text-left">
            {HABIT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleQuickPresetCreate(preset)}
                className="w-full min-h-12 p-3 rounded-2xl bg-[#2C2C2E] border border-[#3A3A3C] flex items-center justify-between active:scale-[0.98] transition-transform"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{ backgroundColor: `${preset.color}22`, color: preset.color }}
                  >
                    <HabitVectorIcon icon={preset.icon} className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-white">{preset.label}</div>
                    <div className="text-xs text-[#8E8E93]">{preset.subtitle}</div>
                  </div>
                </div>
                <Plus className="w-4 h-4 text-indigo-400" />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setEditorHabit(null)}
            className="w-full h-12 rounded-2xl bg-indigo-500 text-white font-semibold text-sm active:scale-[0.98] transition-transform"
          >
            Create Custom Habit
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {activeHabits.map((habit) => {
            const hasSubtasks = Boolean(habit.cycle && habit.cycle.length > 0);
            const agg = aggregateLogsByDate(logs, habit.id);
            const todayTotal = agg.get(todayStr)?.totalValue ?? 0;
            const { streak, atRisk, todayStatus } = currentStreak(
              habit,
              todayStr,
              logs,
              freezeUses
            );

            const subtasks = habit.cycle ?? [];
            const completedSubtasks = hasSubtasks
              ? subtasks.filter(
                  (sub) =>
                    getSubtaskDayStatus(
                      sub,
                      getSubtaskValueForDate(logs, habit.id, sub.id, todayStr)
                    ) === 'goal_hit'
                ).length
              : 0;

            const progress = hasSubtasks
              ? subtasks.length > 0
                ? completedSubtasks / subtasks.length
                : 0
              : habit.currentGoal > 0
              ? todayTotal / habit.currentGoal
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
                    onClick={() => onSelectHabit(habit.id)}
                    aria-label={`View ${habit.name} details`}
                    className="shrink-0 active:scale-95 transition-transform"
                  >
                    <ProgressRing
                      progress={progress}
                      color={habit.color}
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
                              : habit.color,
                        }}
                      />
                    </ProgressRing>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectHabit(habit.id)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-base font-semibold text-white truncate">
                        {habit.name}
                      </span>
                      {todayStatus === 'goal_hit' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400">
                          Goal Hit
                        </span>
                      )}
                      {todayStatus === 'minimum_hit' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/15 text-amber-400">
                          Min Kept
                        </span>
                      )}
                      {todayStatus === 'frozen' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/15 text-sky-400">
                          Frozen
                        </span>
                      )}
                      {todayStatus === 'missed' && atRisk && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-400">
                          At Risk
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex items-center gap-3 text-xs text-[#8E8E93] tabular-nums">
                      <span>
                        {hasSubtasks
                          ? `${completedSubtasks} / ${subtasks.length} workouts`
                          : habit.type === 'boolean'
                          ? todayTotal >= 1
                            ? 'Completed'
                            : 'Not logged'
                          : `${todayTotal} / ${habit.currentGoal} ${habit.unitLabel}`}
                      </span>
                      <span className="inline-flex items-center gap-1 text-white/90 font-medium">
                        <Flame
                          className={`w-3.5 h-3.5 ${
                            todayStatus === 'minimum_hit'
                              ? 'text-amber-400'
                              : atRisk
                              ? 'text-rose-400'
                              : 'text-indigo-400'
                          }`}
                        />
                        {streak}d
                      </span>
                      {habit.freezesAvailable > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-sky-400">
                          <Snowflake className="w-3.5 h-3.5" />
                          {habit.freezesAvailable}
                        </span>
                      )}
                    </div>
                  </button>
                </div>

                {/* Quick-Log Action Row or Subtasks List */}
                {hasSubtasks ? (
                  <div className="mt-3.5 pt-3 border-t border-[#2C2C2E] space-y-2">
                    {subtasks.map((sub) => {
                      const subVal = getSubtaskValueForDate(
                        logs,
                        habit.id,
                        sub.id,
                        todayStr
                      );
                      const subStatus = getSubtaskDayStatus(sub, subVal);
                      const variant = getSubtaskVariantName(sub, todayStr);
                      const subQuick =
                        sub.unitLabel === 'sec'
                          ? [sub.step, sub.step * 2]
                          : [1, sub.step > 1 ? sub.step : 5];

                      return (
                        <div
                          key={sub.id}
                          className="rounded-2xl bg-[#2C2C2E]/65 border border-[#3A3A3C]/70 p-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                subStatus === 'goal_hit'
                                  ? 'bg-emerald-400'
                                  : subStatus === 'minimum_hit'
                                  ? 'bg-amber-400'
                                  : 'bg-[#52525B]'
                              }`}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-white truncate">
                                {sub.name}
                                {variant && (
                                  <span className="text-emerald-400 font-medium">
                                    {' '}
                                    · {variant}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[#8E8E93] tabular-nums">
                                {subVal} / {sub.currentGoal} {sub.unitLabel}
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
                                className="h-9 min-w-10 px-2.5 rounded-xl bg-[#1C1C1E] border border-[#3A3A3C] text-white font-semibold text-xs tabular-nums active:scale-95 transition-transform"
                              >
                                +{amt}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                setCustomLogTarget({ habit, subtask: sub })
                              }
                              aria-label={`Custom log for ${sub.name}`}
                              className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/35 text-indigo-300 flex items-center justify-center active:scale-95 transition-transform"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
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
                          onClick={() => setCustomLogTarget({ habit })}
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
                  currentGoal: customLogTarget.subtask.currentGoal,
                  step: customLogTarget.subtask.step,
                }
              : customLogTarget.habit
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
          onSubmit={async (val, note) => {
            triggerPulse(customLogTarget.habit.id);
            await onLogValue(
              customLogTarget.habit,
              todayStr,
              val,
              note,
              customLogTarget.subtask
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

      {showAchievements && (
        <AchievementsSheet
          levelInfo={levelInfo}
          achievements={achievements}
          onClose={() => setShowAchievements(false)}
        />
      )}
    </div>
  );
}
