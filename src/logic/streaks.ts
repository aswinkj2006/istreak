import type { DayStatus, FreezeUse, Habit, HabitLog, ReviveUse } from '../types/habit';
import { addDaysLocal, daysBetweenLocal } from './dates';
import { getParentCycleDayStatus } from './cycle';

export interface DailyAggregate {
  totalValue: number;
  goalAtTime: number;
}

export interface StreakResult {
  streak: number;
  atRisk: boolean;
  todayStatus: DayStatus;
}

/**
 * Aggregates multiple logs on the same date into a daily total value
 * and the latest recorded goalAtTime for that day.
 */
export function aggregateLogsByDate(
  logs: HabitLog[],
  habitId: string
): Map<string, DailyAggregate> {
  const map = new Map<string, DailyAggregate & { latestCreatedAt: number }>();

  for (const log of logs) {
    if (log.habitId !== habitId) continue;
    const existing = map.get(log.date);
    if (!existing) {
      map.set(log.date, {
        totalValue: log.value,
        goalAtTime: log.goalAtTime,
        latestCreatedAt: log.createdAt,
      });
    } else {
      existing.totalValue += log.value;
      if (log.createdAt >= existing.latestCreatedAt) {
        existing.goalAtTime = log.goalAtTime;
        existing.latestCreatedAt = log.createdAt;
      }
    }
  }

  const result = new Map<string, DailyAggregate>();
  for (const [date, entry] of map.entries()) {
    result.set(date, { totalValue: entry.totalValue, goalAtTime: entry.goalAtTime });
  }
  return result;
}

/**
 * Computes the status of a single day for a habit.
 * Streak continues on `goal_hit`, `minimum_hit`, or `frozen`.
 */
export function dayStatus(
  habit: Habit,
  date: string,
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  preAggregated?: Map<string, DailyAggregate>,
  reviveUses: ReviveUse[] = []
): DayStatus {
  if (habit.cycle && habit.cycle.length > 0) {
    return getParentCycleDayStatus(habit, date, logs, freezeUses, reviveUses);
  }

  const agg = preAggregated ?? aggregateLogsByDate(logs, habit.id);
  const entry = agg.get(date);

  if (entry && entry.totalValue > 0) {
    const target = entry.goalAtTime > 0 ? entry.goalAtTime : habit.currentGoal;
    if (entry.totalValue >= target) {
      return 'goal_hit';
    }
    if (habit.minimumDayValue > 0 && entry.totalValue >= habit.minimumDayValue) {
      return 'minimum_hit';
    }
  }

  const isFrozen = freezeUses.some(
    (f) => f.habitId === habit.id && f.date === date
  );
  if (isFrozen) {
    return 'frozen';
  }

  const isRevived = reviveUses.some(
    (r) => r.habitId === habit.id && r.date === date
  );
  if (isRevived) {
    return 'revived';
  }

  return 'missed';
}

export function isStreakAliveStatus(status: DayStatus): boolean {
  return (
    status === 'goal_hit' ||
    status === 'minimum_hit' ||
    status === 'frozen' ||
    status === 'revived'
  );
}

/**
 * Counts consecutive non-missed days backward from `todayStr`.
 * Today does not break the streak until the day ends; if today is `missed`
 * and yesterday has an active streak, `atRisk` is true.
 */
export function currentStreak(
  habit: Habit,
  todayStr: string,
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  reviveUses: ReviveUse[] = []
): StreakResult {
  const agg = aggregateLogsByDate(logs, habit.id);
  const todayStatus = dayStatus(habit, todayStr, logs, freezeUses, agg, reviveUses);

  let cursor = todayStr;
  let atRisk = false;

  if (!isStreakAliveStatus(todayStatus)) {
    cursor = addDaysLocal(todayStr, -1);
  }

  let streak = 0;
  const maxLookback = 3650;
  for (let i = 0; i < maxLookback; i++) {
    const status = dayStatus(habit, cursor, logs, freezeUses, agg, reviveUses);
    if (!isStreakAliveStatus(status)) {
      break;
    }
    streak += 1;
    cursor = addDaysLocal(cursor, -1);
  }

  if (!isStreakAliveStatus(todayStatus) && streak > 0) {
    atRisk = true;
  }

  return { streak, atRisk, todayStatus };
}

/**
 * Computes the longest consecutive streak from logs and freeze uses up to `todayStr`.
 */
export function longestStreak(
  habit: Habit,
  todayStr: string,
  logs: HabitLog[],
  freezeUses: FreezeUse[]
): number {
  const agg = aggregateLogsByDate(logs, habit.id);
  const habitFreezes = freezeUses.filter((f) => f.habitId === habit.id);

  const allDates: string[] = [
    ...Array.from(agg.keys()),
    ...habitFreezes.map((f) => f.date),
  ].filter((d) => d <= todayStr);

  if (allDates.length === 0) return 0;

  allDates.sort();
  const earliest = allDates[0];
  const totalDays = Math.min(3650, daysBetweenLocal(earliest, todayStr) + 1);

  let best = 0;
  let running = 0;

  for (let i = 0; i < totalDays; i++) {
    const d = addDaysLocal(earliest, i);
    const status = dayStatus(habit, d, logs, freezeUses, agg);
    if (isStreakAliveStatus(status)) {
      running += 1;
      if (running > best) best = running;
    } else {
      running = 0;
    }
  }

  return best;
}

export function totalVolume(habitId: string, logs: HabitLog[]): number {
  let sum = 0;
  for (const log of logs) {
    if (log.habitId === habitId) {
      sum += log.value;
    }
  }
  return sum;
}

export function personalRecord(habitId: string, logs: HabitLog[]): number {
  const agg = aggregateLogsByDate(logs, habitId);
  let max = 0;
  for (const entry of agg.values()) {
    if (entry.totalValue > max) {
      max = entry.totalValue;
    }
  }
  return max;
}

/**
 * Computes how many freezes should be earned from a streak (1 per 7 days, max 2).
 */
export function freezesEarnedForStreak(streak: number, maxStored = 2): number {
  if (streak <= 0) return 0;
  return Math.min(maxStored, Math.floor(streak / 7));
}

/**
 * Auto-consumes a freeze for a missed past day if `freezesAvailable > 0`.
 */
export function tryConsumeFreeze(
  habit: Habit,
  date: string,
  logs: HabitLog[],
  freezeUses: FreezeUse[]
): { consumed: boolean; nextFreezesAvailable: number } {
  const status = dayStatus(habit, date, logs, freezeUses);
  if (status === 'missed' && habit.freezesAvailable > 0) {
    return {
      consumed: true,
      nextFreezesAvailable: habit.freezesAvailable - 1,
    };
  }
  return {
    consumed: false,
    nextFreezesAvailable: habit.freezesAvailable,
  };
}
