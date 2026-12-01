import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import type { FreezeUse, Habit, HabitLog } from '../types/habit';
import { effectiveDate, formatLocalDate, getLastNDays, parseLocalDate } from './dates';
import { aggregateLogsByDate, dayStatus, isStreakAliveStatus } from './streaks';

export interface CombinedHeatmapCell {
  date: string;
  completedCount: number;
  goalHitCount: number;
  activeCount: number;
  ratio: number; // 0..1
  isFuture: boolean;
}

export interface PeriodBarPoint {
  label: string;
  completedHabits: number;
  consistencyPct: number;
}

export function computeCombinedHeatmap(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  todayStr: string,
  weekStartsOn: 0 | 1,
  cutoffHour: number
): CombinedHeatmapCell[] {
  const activeHabits = habits.filter((h) => !h.archived);
  const aggMap = new Map(
    activeHabits.map((h) => [h.id, aggregateLogsByDate(logs, h.id)])
  );

  const todayDate = parseLocalDate(todayStr);
  const gridEnd = endOfWeek(todayDate, { weekStartsOn });
  const gridStart = addDays(subWeeks(gridEnd, 11), -6);

  const cells: CombinedHeatmapCell[] = [];
  for (let i = 0; i < 84; i++) {
    const dateStr = formatLocalDate(addDays(gridStart, i));
    const isFuture = dateStr > todayStr;

    if (isFuture) {
      cells.push({
        date: dateStr,
        completedCount: 0,
        goalHitCount: 0,
        activeCount: 0,
        ratio: 0,
        isFuture: true,
      });
      continue;
    }

    let eligible = 0;
    let completed = 0;
    let goalHits = 0;

    for (const habit of activeHabits) {
      const createdStr = effectiveDate(new Date(habit.createdAt), cutoffHour);
      if (dateStr < createdStr) continue;
      eligible += 1;
      const status = dayStatus(
        habit,
        dateStr,
        logs,
        freezeUses,
        aggMap.get(habit.id)
      );
      if (isStreakAliveStatus(status)) completed += 1;
      if (status === 'goal_hit') goalHits += 1;
    }

    cells.push({
      date: dateStr,
      completedCount: completed,
      goalHitCount: goalHits,
      activeCount: eligible,
      ratio: eligible > 0 ? completed / eligible : 0,
      isFuture: false,
    });
  }

  return cells;
}

export function computeConsistencyPercentage(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  todayStr: string,
  days: number,
  cutoffHour: number
): number {
  const activeHabits = habits.filter((h) => !h.archived);
  if (activeHabits.length === 0) return 0;

  const aggMap = new Map(
    activeHabits.map((h) => [h.id, aggregateLogsByDate(logs, h.id)])
  );
  const windowDates = getLastNDays(todayStr, days);

  let possible = 0;
  let completed = 0;

  for (const dateStr of windowDates) {
    for (const habit of activeHabits) {
      const createdStr = effectiveDate(new Date(habit.createdAt), cutoffHour);
      if (dateStr < createdStr) continue;
      possible += 1;
      const status = dayStatus(
        habit,
        dateStr,
        logs,
        freezeUses,
        aggMap.get(habit.id)
      );
      if (isStreakAliveStatus(status)) completed += 1;
    }
  }

  return possible > 0 ? Math.round((completed / possible) * 100) : 0;
}

export function computeWeeklyBars(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  todayStr: string,
  weeks: number,
  weekStartsOn: 0 | 1,
  cutoffHour: number
): PeriodBarPoint[] {
  const activeHabits = habits.filter((h) => !h.archived);
  const aggMap = new Map(
    activeHabits.map((h) => [h.id, aggregateLogsByDate(logs, h.id)])
  );
  const todayDate = parseLocalDate(todayStr);

  const points: PeriodBarPoint[] = [];
  for (let w = weeks - 1; w >= 0; w--) {
    const wkStart = startOfWeek(subWeeks(todayDate, w), { weekStartsOn });
    const wkEnd = endOfWeek(wkStart, { weekStartsOn });

    let possible = 0;
    let completed = 0;

    for (let d = 0; d < 7; d++) {
      const dateStr = formatLocalDate(addDays(wkStart, d));
      if (dateStr > todayStr) continue;

      for (const habit of activeHabits) {
        const createdStr = effectiveDate(new Date(habit.createdAt), cutoffHour);
        if (dateStr < createdStr) continue;
        possible += 1;
        const status = dayStatus(
          habit,
          dateStr,
          logs,
          freezeUses,
          aggMap.get(habit.id)
        );
        if (isStreakAliveStatus(status)) completed += 1;
      }
    }

    const label = format(wkStart, 'M/d');
    void wkEnd;
    points.push({
      label,
      completedHabits: completed,
      consistencyPct: possible > 0 ? Math.round((completed / possible) * 100) : 0,
    });
  }

  return points;
}

export function computeMonthlyBars(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  todayStr: string,
  months: number,
  cutoffHour: number
): PeriodBarPoint[] {
  const activeHabits = habits.filter((h) => !h.archived);
  const aggMap = new Map(
    activeHabits.map((h) => [h.id, aggregateLogsByDate(logs, h.id)])
  );
  const todayDate = parseLocalDate(todayStr);

  const points: PeriodBarPoint[] = [];
  for (let m = months - 1; m >= 0; m--) {
    const mDate = subMonths(todayDate, m);
    const mStart = startOfMonth(mDate);
    const mEnd = endOfMonth(mDate);
    const totalDays = mEnd.getDate();

    let possible = 0;
    let completed = 0;

    for (let d = 0; d < totalDays; d++) {
      const dateStr = formatLocalDate(addDays(mStart, d));
      if (dateStr > todayStr) continue;

      for (const habit of activeHabits) {
        const createdStr = effectiveDate(new Date(habit.createdAt), cutoffHour);
        if (dateStr < createdStr) continue;
        possible += 1;
        const status = dayStatus(
          habit,
          dateStr,
          logs,
          freezeUses,
          aggMap.get(habit.id)
        );
        if (isStreakAliveStatus(status)) completed += 1;
      }
    }

    points.push({
      label: format(mStart, 'MMM'),
      completedHabits: completed,
      consistencyPct: possible > 0 ? Math.round((completed / possible) * 100) : 0,
    });
  }

  return points;
}
