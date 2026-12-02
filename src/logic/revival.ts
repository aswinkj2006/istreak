import { addDays, format, startOfWeek } from 'date-fns';
import type {
  FreezeUse,
  Habit,
  HabitLog,
  HabitType,
  ReviveUse,
} from '../types/habit';
import { getSubtaskValueForDate } from './cycle';
import { addDaysLocal, effectiveDate, formatLocalDate, parseLocalDate } from './dates';
import {
  aggregateLogsByDate,
  currentStreak,
  dayStatus,
  isStreakAliveStatus,
} from './streaks';

export interface BrokenStreakInfo {
  previousStreak: number;
  daysMissed: number;
  cappedDays: number; // 1..5
  missedDates: string[];
}

export interface WeeklyStreakDay {
  date: string;
  label: string;
  kept: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface WeeklyStreakSummary {
  keptDays: number;
  totalDaysElapsed: number;
  days: WeeklyStreakDay[];
}

/**
 * Detects if a habit's streak is currently broken (yesterday was missed)
 * and had a prior streak of >= 1 day within the last 30 days.
 */
export function detectBrokenStreak(
  habit: Habit,
  todayStr: string,
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  reviveUses: ReviveUse[],
  cutoffHour: number
): BrokenStreakInfo | null {
  const { streak } = currentStreak(habit, todayStr, logs, freezeUses, reviveUses);
  if (streak > 0) return null;

  const createdStr = effectiveDate(new Date(habit.createdAt), cutoffHour);
  const agg = aggregateLogsByDate(logs, habit.id);
  const missedDates: string[] = [];

  let cursor = addDaysLocal(todayStr, -1);
  let foundAliveDate: string | null = null;

  for (let i = 0; i < 30; i++) {
    if (cursor < createdStr) break;
    const status = dayStatus(habit, cursor, logs, freezeUses, agg, reviveUses);
    if (isStreakAliveStatus(status)) {
      foundAliveDate = cursor;
      break;
    }
    missedDates.unshift(cursor);
    cursor = addDaysLocal(cursor, -1);
  }

  if (!foundAliveDate || missedDates.length === 0) {
    return null;
  }

  // Count the prior streak ending on foundAliveDate
  let previousStreak = 0;
  let streakCursor = foundAliveDate;
  for (let i = 0; i < 3650; i++) {
    const status = dayStatus(habit, streakCursor, logs, freezeUses, agg, reviveUses);
    if (!isStreakAliveStatus(status)) break;
    previousStreak += 1;
    streakCursor = addDaysLocal(streakCursor, -1);
  }

  if (previousStreak === 0) return null;

  return {
    previousStreak,
    daysMissed: missedDates.length,
    cappedDays: Math.min(5, missedDates.length),
    missedDates,
  };
}

/**
 * Computes the extra comeback amount per missed day (capped at 5 days):
 * - minutes/duration: +10 per day (max +50)
 * - sec (e.g. Planks): +10 per day (max +50)
 * - reps (Calisthenics): +2 per day (max +10)
 * - other count (e.g. DSA problems): +1 per day (max +5)
 * - boolean: 0 (just complete it)
 */
export function computeRevivalBonus(
  unitLabel: string,
  type: HabitType,
  cappedDays: number
): number {
  const days = Math.max(1, Math.min(5, cappedDays));
  const unit = unitLabel.toLowerCase();

  if (type === 'boolean') return 0;
  if (type === 'duration' || unit.includes('min') || unit === 'sec') {
    return 10 * days;
  }
  if (unit === 'reps' || unit === 'rep') {
    return 2 * days;
  }
  return 1 * days;
}

export function getRevivalTargetForHabit(habit: Habit, cappedDays: number): number {
  return habit.currentGoal + computeRevivalBonus(habit.unitLabel, habit.type, cappedDays);
}

export function getRevivalSubtaskTargets(
  habit: Habit,
  cappedDays: number
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const sub of habit.cycle ?? []) {
    map[sub.id] =
      sub.currentGoal + computeRevivalBonus(sub.unitLabel, 'count', cappedDays);
  }
  return map;
}

export function isRevivalGoalMetToday(
  habit: Habit,
  todayStr: string,
  logs: HabitLog[],
  cappedDays: number
): boolean {
  if (habit.cycle && habit.cycle.length > 0) {
    const targets = getRevivalSubtaskTargets(habit, cappedDays);
    return habit.cycle.every((sub) => {
      const val = getSubtaskValueForDate(logs, habit.id, sub.id, todayStr);
      return val >= (targets[sub.id] ?? sub.currentGoal);
    });
  }

  const agg = aggregateLogsByDate(logs, habit.id);
  const todayVal = agg.get(todayStr)?.totalValue ?? 0;
  return todayVal >= getRevivalTargetForHabit(habit, cappedDays);
}

/**
 * Computes Overall Streak (Option A): a day counts if ALL active habits
 * created on or before that day are kept alive.
 */
export function computeOverallStreak(
  habits: Habit[],
  todayStr: string,
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  reviveUses: ReviveUse[],
  cutoffHour: number
): { streak: number; atRisk: boolean; todayAllKept: boolean } {
  const active = habits.filter((h) => !h.archived);
  if (active.length === 0) {
    return { streak: 0, atRisk: false, todayAllKept: false };
  }

  const aggMap = new Map(active.map((h) => [h.id, aggregateLogsByDate(logs, h.id)]));

  const isDayAllKept = (dateStr: string): boolean => {
    let eligible = 0;
    for (const h of active) {
      const createdStr = effectiveDate(new Date(h.createdAt), cutoffHour);
      if (dateStr < createdStr) continue;
      eligible += 1;
      const status = dayStatus(
        h,
        dateStr,
        logs,
        freezeUses,
        aggMap.get(h.id),
        reviveUses
      );
      if (!isStreakAliveStatus(status)) return false;
    }
    return eligible > 0;
  };

  const todayAllKept = isDayAllKept(todayStr);
  let cursor = todayAllKept ? todayStr : addDaysLocal(todayStr, -1);
  let streak = 0;

  for (let i = 0; i < 3650; i++) {
    if (!isDayAllKept(cursor)) break;
    streak += 1;
    cursor = addDaysLocal(cursor, -1);
  }

  return {
    streak,
    atRisk: !todayAllKept && streak > 0,
    todayAllKept,
  };
}

/**
 * Computes the 7-day weekly streak strip (Mon-Sun or Sun-Sat) for the current week.
 */
export function computeWeeklyStreakDays(
  habits: Habit[],
  todayStr: string,
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  reviveUses: ReviveUse[],
  weekStartsOn: 0 | 1,
  cutoffHour: number
): WeeklyStreakSummary {
  const active = habits.filter((h) => !h.archived);
  const aggMap = new Map(active.map((h) => [h.id, aggregateLogsByDate(logs, h.id)]));
  const weekStart = startOfWeek(parseLocalDate(todayStr), { weekStartsOn });

  const days: WeeklyStreakDay[] = [];
  let keptDays = 0;
  let totalDaysElapsed = 0;

  for (let i = 0; i < 7; i++) {
    const d = addDays(weekStart, i);
    const dateStr = formatLocalDate(d);
    const isFuture = dateStr > todayStr;
    const isToday = dateStr === todayStr;

    let kept = false;
    if (!isFuture && active.length > 0) {
      totalDaysElapsed += 1;
      let eligible = 0;
      let allKept = true;
      for (const h of active) {
        const createdStr = effectiveDate(new Date(h.createdAt), cutoffHour);
        if (dateStr < createdStr) continue;
        eligible += 1;
        const status = dayStatus(
          h,
          dateStr,
          logs,
          freezeUses,
          aggMap.get(h.id),
          reviveUses
        );
        if (!isStreakAliveStatus(status)) {
          allKept = false;
          break;
        }
      }
      kept = eligible > 0 && allKept;
      if (kept) keptDays += 1;
    }

    days.push({
      date: dateStr,
      label: format(d, 'EEEEE'),
      kept,
      isToday,
      isFuture,
    });
  }

  return { keptDays, totalDaysElapsed, days };
}
