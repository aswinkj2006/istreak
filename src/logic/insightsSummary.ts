import { getDay } from 'date-fns';
import type {
  FreezeUse,
  GoalHistoryEntry,
  Habit,
  HabitLog,
  ReviveUse,
} from '../types/habit';
import {
  computeConsistencyRates,
  computeCrossHabitInsights,
  computeGoalAttainmentPct,
  computeGoalStability,
  computeLogTimeDistribution,
  computeRecoveryTime,
  computeWeekdayPattern,
} from './analytics';
import { effectiveDate, getLastNDays, parseLocalDate } from './dates';
import { aggregateLogsByDate, currentStreak, dayStatus } from './streaks';

export interface HabitInsightSummary {
  name: string;
  unit: string;
  currentGoal: number;
  streak: number;
  last30DaysSummary: {
    activeDays: number;
    goalHitDays: number;
    minimumHitDays: number;
    frozenDays: number;
    missedDays: number;
    totalVolume: number;
  };
  weekdayAverages: Record<string, number>;
  goalChanges: {
    date: string;
    oldGoal: number;
    newGoal: number;
    reason: string;
  }[];
}

export interface InsightsRequestPayload {
  habits: HabitInsightSummary[];
  analytics?: {
    consistencyRates: { d7: number; d30: number; d90: number };
    goalAttainmentPct: number | null;
    avgRecoveryDays: number | null;
    predictiveWarning: string | null;
    peakLogTime: string | null;
    goalReversalRatePct: number;
    canaryHabitName: string | null;
  };
}

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/**
 * Builds an anonymized, summarized 30-day payload for `/api/insights`.
 * Never includes raw log entries or notes.
 */
export function buildInsightsPayload(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  goalHistory: GoalHistoryEntry[],
  todayStr: string,
  cutoffHour: number,
  reviveUses: ReviveUse[] = [],
  weekStartsOn: 0 | 1 = 1
): InsightsRequestPayload {
  const activeHabits = habits.filter((h) => !h.archived);
  const windowDates = getLastNDays(todayStr, 30);

  const summaries: HabitInsightSummary[] = activeHabits.map((habit) => {
    const agg = aggregateLogsByDate(logs, habit.id);
    const { streak } = currentStreak(habit, todayStr, logs, freezeUses);
    const createdStr = effectiveDate(new Date(habit.createdAt), cutoffHour);

    let activeDays = 0;
    let goalHitDays = 0;
    let minimumHitDays = 0;
    let frozenDays = 0;
    let missedDays = 0;
    let totalVolume = 0;

    const weekdaySums = [0, 0, 0, 0, 0, 0, 0];
    const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];

    for (const dateStr of windowDates) {
      if (dateStr < createdStr) continue;
      activeDays += 1;
      const entry = agg.get(dateStr);
      const val = entry?.totalValue ?? 0;
      totalVolume += val;

      const wd = getDay(parseLocalDate(dateStr));
      weekdaySums[wd] += val;
      weekdayCounts[wd] += 1;

      const status = dayStatus(habit, dateStr, logs, freezeUses, agg);
      if (status === 'goal_hit') goalHitDays += 1;
      else if (status === 'minimum_hit') minimumHitDays += 1;
      else if (status === 'frozen') frozenDays += 1;
      else missedDays += 1;
    }

    const weekdayAverages: Record<string, number> = {};
    for (let i = 0; i < 7; i++) {
      weekdayAverages[WEEKDAY_NAMES[i]] =
        weekdayCounts[i] > 0
          ? Math.round((weekdaySums[i] / weekdayCounts[i]) * 100) / 100
          : 0;
    }

    const cutoffDate = windowDates[0];
    const recentChanges = goalHistory
      .filter((g) => g.habitId === habit.id && g.date >= cutoffDate)
      .map((g) => ({
        date: g.date,
        oldGoal: g.oldGoal,
        newGoal: g.newGoal,
        reason: g.reason,
      }));

    return {
      name: habit.name,
      unit: habit.unitLabel,
      currentGoal: habit.currentGoal,
      streak,
      last30DaysSummary: {
        activeDays,
        goalHitDays,
        minimumHitDays,
        frozenDays,
        missedDays,
        totalVolume,
      },
      weekdayAverages,
      goalChanges: recentChanges,
    };
  });

  const consistencyRates = computeConsistencyRates(
    habits,
    logs,
    freezeUses,
    reviveUses,
    todayStr,
    cutoffHour
  );
  const goalAttainmentPct = computeGoalAttainmentPct(habits, logs, todayStr, 30);
  const recovery = computeRecoveryTime(
    habits,
    logs,
    freezeUses,
    reviveUses,
    todayStr,
    cutoffHour
  );
  const weekday = computeWeekdayPattern(
    habits,
    logs,
    freezeUses,
    reviveUses,
    todayStr,
    weekStartsOn,
    cutoffHour
  );
  const timeDist = computeLogTimeDistribution(logs);
  const stability = computeGoalStability(goalHistory);
  const cross = computeCrossHabitInsights(
    habits,
    logs,
    freezeUses,
    reviveUses,
    todayStr,
    cutoffHour
  );

  return {
    habits: summaries,
    analytics: {
      consistencyRates,
      goalAttainmentPct,
      avgRecoveryDays: recovery.avgDays,
      predictiveWarning: weekday.predictiveWarning,
      peakLogTime: timeDist.peakBucket,
      goalReversalRatePct: stability.reversalRatePct,
      canaryHabitName: cross.ready ? cross.canaryHabitName : null,
    },
  };
}
