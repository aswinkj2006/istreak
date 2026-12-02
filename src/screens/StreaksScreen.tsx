import { useState } from 'react';
import { format } from 'date-fns';
import {
  Check,
  ChevronRight,
  Flame,
  Plus,
  RotateCcw,
  ShieldCheck,
  Snowflake,
  Trophy,
  X,
} from 'lucide-react';
import { HABIT_PRESETS, type HabitPreset } from '../db/presets';
import { getSubtaskDayStatus, getSubtaskValueForDate } from '../logic/cycle';
import { effectiveDate, parseLocalDate } from '../logic/dates';
import {
  computeAchievements,
  computeLevelInfo,
  computeTotalXp,
} from '../logic/gamification';
import {
  computeOverallStreak,
  computeWeeklyStreakDays,
  detectBrokenStreak,
  getRevivalTargetForHabit,
  type BrokenStreakInfo,
} from '../logic/revival';
import type { GoalAdjustmentNotification } from '../logic/rollover';
import { aggregateLogsByDate, currentStreak, longestStreak } from '../logic/streaks';
import type {
  ActiveRevival,
  AppSettings,
  FreezeUse,
  GoalHistoryEntry,
  Habit,
  HabitLog,
  ReviveUse,
} from '../types/habit';
import { AchievementsSheet } from '../components/AchievementsSheet';
import { HabitEditorSheet } from '../components/HabitEditorSheet';
import { ProgressRing } from '../components/ProgressRing';
import {
  HabitVectorIcon,
  IStreakMark,
  LevelBadgeVector,
} from '../components/VectorIcons';

interface StreaksScreenProps {
  habits: Habit[];
  logs: HabitLog[];
  freezeUses: FreezeUse[];
  reviveUses: ReviveUse[];
  goalHistory: GoalHistoryEntry[];
  settings: AppSettings;
  goalNotifications: GoalAdjustmentNotification[];
  milestoneBanner: { habitName: string; streak: number } | null;
  onSelectHabit: (habitId: string) => void;
  onGoToLog: () => void;
  onGoToSettings: () => void;
  onDismissBackupBanner: () => void;
  onStartRevival: (habit: Habit, broken: BrokenStreakInfo) => Promise<void>;
  onUndoGoalChange: (notification: GoalAdjustmentNotification) => Promise<void>;
  onDismissGoalNotification: (id: string) => void;
  onDismissMilestone: () => void;
  onSaveHabit: (
    data: Omit<Habit, 'id' | 'createdAt' | 'freezesAvailable' | 'archived'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteHabit: (id: string) => Promise<void>;
}

export function StreaksScreen({
  habits,
  logs,
  freezeUses,
  reviveUses,
  goalHistory,
  settings,
  goalNotifications,
  milestoneBanner,
  onSelectHabit,
  onGoToLog,
  onGoToSettings,
  onDismissBackupBanner,
  onStartRevival,
  onUndoGoalChange,
  onDismissGoalNotification,
  onDismissMilestone,
  onSaveHabit,
  onDeleteHabit,
}: StreaksScreenProps) {
  const todayStr = effectiveDate(new Date(), settings.dayCutoffHour);
  const displayDate = format(parseLocalDate(todayStr), 'EEEE, MMM d');

  const [editorHabit, setEditorHabit] = useState<Habit | null | undefined>(undefined);
  const [showAchievements, setShowAchievements] = useState(false);

  const activeHabits = habits.filter((h) => !h.archived);

  const overall = computeOverallStreak(
    activeHabits,
    todayStr,
    logs,
    freezeUses,
    reviveUses,
    settings.dayCutoffHour
  );
  const weekly = computeWeeklyStreakDays(
    activeHabits,
    todayStr,
    logs,
    freezeUses,
    reviveUses,
    settings.weekStartsOn,
    settings.dayCutoffHour
  );

  const xp = computeTotalXp(activeHabits, logs, freezeUses, goalHistory, todayStr);
  const levelInfo = computeLevelInfo(xp);
  const achievements = computeAchievements(
    activeHabits,
    logs,
    freezeUses,
    goalHistory,
    todayStr
  );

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
      cycleIndex: preset.cycle ? 0 : undefined,
      cycleCompletions: preset.cycle ? 0 : undefined,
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

      {/* Backup Safety Reminder */}
      {!settings.backupBannerDismissed && activeHabits.length > 0 && (
        <div className="mb-4 rounded-2xl bg-[#1C1C1E] border border-indigo-500/30 p-3.5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0" />
            <p className="text-xs text-[#E5E5EA] leading-snug">
              Keep your streaks safe — export a JSON backup anytime in Settings.
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onGoToSettings}
              className="h-8 px-2.5 rounded-xl bg-indigo-500/20 text-indigo-300 text-[11px] font-semibold"
            >
              Backup
            </button>
            <button
              type="button"
              onClick={onDismissBackupBanner}
              aria-label="Dismiss backup reminder"
              className="w-8 h-8 rounded-xl flex items-center justify-center text-[#8E8E93]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Overall Streak & Weekly Streak Hero Card */}
      {activeHabits.length > 0 && (
        <section className="mb-4 rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium uppercase tracking-wider text-[#8E8E93]">
                  Overall Streak
                </span>
                {overall.atRisk && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-400">
                    At Risk
                  </span>
                )}
                {overall.todayAllKept && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400">
                    All Kept
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-4xl font-bold text-white tabular-nums tracking-tight">
                  {overall.streak}d
                </span>
                <span className="text-xs text-[#8E8E93] tabular-nums">
                  {weekly.keptDays} / 7 days this week
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onGoToLog}
              className="h-11 px-4 rounded-2xl bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-indigo-500/20 active:scale-95 transition-transform shrink-0"
            >
              Log Today
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* 7-Day Weekly Streak Strip */}
          <div className="pt-3 border-t border-[#2C2C2E] grid grid-cols-7 gap-1.5">
            {weekly.days.map((d) => (
              <div key={d.date} className="flex flex-col items-center gap-1.5">
                <span
                  className={`text-[10px] font-medium ${
                    d.isToday ? 'text-indigo-400' : 'text-[#8E8E93]'
                  }`}
                >
                  {d.label}
                </span>
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
                    d.kept
                      ? 'bg-indigo-500 text-white'
                      : d.isFuture
                      ? 'bg-[#141416] border border-dashed border-white/10 text-[#52525B]'
                      : d.isToday
                      ? 'bg-[#2C2C2E] border-2 border-indigo-400 text-white'
                      : 'bg-[#2C2C2E] text-[#8E8E93]'
                  }`}
                >
                  {d.kept ? (
                    <Check className="w-4 h-4" strokeWidth={2.5} />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-current opacity-40" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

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
        <div className="mb-4 rounded-2xl bg-indigo-500/15 border border-indigo-500/40 p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/25 flex items-center justify-center text-indigo-300 shrink-0">
              <Trophy className="w-5 h-5" />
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

      {/* Adaptive Goal Notifications */}
      {goalNotifications.length > 0 && (
        <div className="space-y-2 mb-4">
          {goalNotifications.map((notif) => (
            <div
              key={notif.historyEntry.id}
              className="rounded-2xl bg-[#1C1C1E] border border-[#3A3A3C] p-3.5 flex items-center justify-between gap-2.5"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {notif.habitName}: {notif.historyEntry.reason === 'ramp_up' ? 'Raised' : 'Eased'} to{' '}
                  {notif.historyEntry.newGoal} {notif.unitLabel}/day
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onUndoGoalChange(notif)}
                  className="h-9 px-2.5 rounded-xl bg-[#2C2C2E] text-xs font-medium text-indigo-300 flex items-center gap-1"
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
          ))}
        </div>
      )}

      {/* Empty State or Individual Streak Cards */}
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
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-medium uppercase tracking-wider text-[#8E8E93]">
              Individual Streaks
            </h2>
            <button
              type="button"
              onClick={onGoToLog}
              className="text-xs font-medium text-indigo-400"
            >
              Open Logger →
            </button>
          </div>

          {activeHabits.map((habit) => {
            const hasSubtasks = Boolean(habit.cycle && habit.cycle.length > 0);
            const agg = aggregateLogsByDate(logs, habit.id);
            const todayTotal = agg.get(todayStr)?.totalValue ?? 0;
            const { streak, atRisk, todayStatus } = currentStreak(
              habit,
              todayStr,
              logs,
              freezeUses,
              reviveUses
            );
            const best = longestStreak(habit, todayStr, logs, freezeUses);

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

            const activeRevival: ActiveRevival | undefined =
              settings.activeRevivals?.[habit.id]?.targetDate === todayStr
                ? settings.activeRevivals[habit.id]
                : undefined;

            const broken =
              !activeRevival
                ? detectBrokenStreak(
                    habit,
                    todayStr,
                    logs,
                    freezeUses,
                    reviveUses,
                    settings.dayCutoffHour
                  )
                : null;

            return (
              <div
                key={habit.id}
                className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4 space-y-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectHabit(habit.id)}
                  className="w-full flex items-center gap-3.5 text-left"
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
                          todayStatus === 'minimum_hit' ? '#F59E0B' : habit.color,
                      }}
                    />
                  </ProgressRing>

                  <div className="flex-1 min-w-0">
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
                      {todayStatus === 'revived' && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-violet-500/15 text-violet-300">
                          Revived
                        </span>
                      )}
                      {todayStatus === 'missed' && atRisk && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-500/15 text-rose-400">
                          At Risk
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex items-center gap-3 text-xs text-[#8E8E93] tabular-nums">
                      <span className="inline-flex items-center gap-1 text-white font-semibold">
                        <Flame
                          className={`w-3.5 h-3.5 ${
                            todayStatus === 'minimum_hit'
                              ? 'text-amber-400'
                              : atRisk
                              ? 'text-rose-400'
                              : 'text-indigo-400'
                          }`}
                        />
                        {streak}d streak
                      </span>
                      <span>Best: {best}d</span>
                      {habit.freezesAvailable > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-sky-400">
                          <Snowflake className="w-3.5 h-3.5" />
                          {habit.freezesAvailable}
                        </span>
                      )}
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-[#8E8E93] shrink-0" />
                </button>

                {/* Revival Prompt if Streak is Broken */}
                {broken && (
                  <div className="rounded-2xl bg-violet-500/10 border border-violet-500/35 p-3 flex items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-violet-200">
                        Revive {broken.previousStreak}d Streak
                      </div>
                      <div className="text-[11px] text-[#8E8E93] mt-0.5">
                        {hasSubtasks
                          ? `Missed ${broken.daysMissed}d · Complete scaled subtasks today`
                          : `Missed ${broken.daysMissed}d · Log ${getRevivalTargetForHabit(
                              habit,
                              broken.cappedDays
                            )} ${habit.unitLabel} today`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartRevival(habit, broken)}
                      className="h-9 px-3 rounded-xl bg-violet-500 text-white text-xs font-semibold shrink-0 active:scale-95 transition-transform"
                    >
                      Revive
                    </button>
                  </div>
                )}

                {activeRevival && (
                  <button
                    type="button"
                    onClick={onGoToLog}
                    className="w-full rounded-2xl bg-violet-500/15 border border-violet-500/40 px-3 py-2.5 flex items-center justify-between text-xs text-violet-200"
                  >
                    <span className="font-medium">
                      Revival Active · Restoring {activeRevival.previousStreak}d streak
                    </span>
                    <span className="font-semibold text-violet-300">Log →</span>
                  </button>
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
