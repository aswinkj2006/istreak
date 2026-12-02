import { format, getDay, startOfMonth, subMonths } from 'date-fns';
import type {
  FreezeUse,
  GoalHistoryEntry,
  Habit,
  HabitLog,
  ReviveUse,
} from '../types/habit';
import {
  addDaysLocal,
  daysBetweenLocal,
  effectiveDate,
  formatLocalDate,
  getLastNDays,
  parseLocalDate,
} from './dates';
import { computeWeeklyBars } from './overview';
import {
  aggregateLogsByDate,
  dayStatus,
  isStreakAliveStatus,
} from './streaks';

export interface ConsistencyRates {
  d7: number;
  d30: number;
  d90: number;
}

export interface WeekdayPoint {
  dayIndex: number;
  label: string;
  fullName: string;
  hitRatePct: number;
  missRatePct: number;
  sampleDays: number;
}

export interface VolumeTrendPoint {
  label: string;
  completedHabits: number;
  trend: number;
}

export interface GoalStabilityStats {
  totalChanges: number;
  rampUps: number;
  rampDowns: number;
  reversalRatePct: number;
  avgDaysAtLevel: number | null;
}

export interface StreakBreakStats {
  totalBreaks: number;
  topBreakWeekday: string | null;
  minimumHitBeforeBreakPct: number;
}

export interface LogTimeStats {
  peakBucket: string | null;
  buckets: { label: string; count: number }[];
}

export interface CrossHabitInsights {
  ready: boolean;
  sharedDays: number;
  minSampleDays: number;
  canaryHabitName: string | null;
}

export interface WeeklyReviewStats {
  consistencyPct: number;
  volumeDeltaPct: number | null;
  weakestDay: string | null;
}

export interface MonthlyReportStats {
  thisMonthPct: number;
  lastMonthPct: number | null;
  deltaPct: number | null;
  logsThisMonth: number;
}

const FULL_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function computeWindowGoalHitRate(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  reviveUses: ReviveUse[],
  todayStr: string,
  days: number,
  cutoffHour: number
): number {
  const active = habits.filter((h) => !h.archived);
  if (active.length === 0) return 0;

  const aggMap = new Map(active.map((h) => [h.id, aggregateLogsByDate(logs, h.id)]));
  const dates = getLastNDays(todayStr, days);

  let possible = 0;
  let hits = 0;

  for (const d of dates) {
    for (const h of active) {
      const createdStr = effectiveDate(new Date(h.createdAt), cutoffHour);
      if (d < createdStr) continue;
      possible += 1;
      const status = dayStatus(h, d, logs, freezeUses, aggMap.get(h.id), reviveUses);
      if (status === 'goal_hit') hits += 1;
    }
  }

  return possible > 0 ? Math.round((hits / possible) * 100) : 0;
}

export function computeConsistencyRates(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  reviveUses: ReviveUse[],
  todayStr: string,
  cutoffHour: number
): ConsistencyRates {
  return {
    d7: computeWindowGoalHitRate(habits, logs, freezeUses, reviveUses, todayStr, 7, cutoffHour),
    d30: computeWindowGoalHitRate(habits, logs, freezeUses, reviveUses, todayStr, 30, cutoffHour),
    d90: computeWindowGoalHitRate(habits, logs, freezeUses, reviveUses, todayStr, 90, cutoffHour),
  };
}

export function computeGoalAttainmentPct(
  habits: Habit[],
  logs: HabitLog[],
  todayStr: string,
  days = 30
): number | null {
  const active = habits.filter((h) => !h.archived && !h.cycle?.length);
  if (active.length === 0) return null;

  const cutoffDate = getLastNDays(todayStr, days)[0];
  let sumRatio = 0;
  let count = 0;

  for (const h of active) {
    const agg = aggregateLogsByDate(logs, h.id);
    for (const [dateStr, entry] of agg.entries()) {
      if (dateStr < cutoffDate || dateStr > todayStr) continue;
      const goal = entry.goalAtTime > 0 ? entry.goalAtTime : h.currentGoal;
      if (goal > 0) {
        sumRatio += entry.totalValue / goal;
        count += 1;
      }
    }
  }

  return count > 0 ? Math.round((sumRatio / count) * 100) : null;
}

export function computeRecoveryTime(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  reviveUses: ReviveUse[],
  todayStr: string,
  cutoffHour: number
): { avgDays: number | null; recoveries: number } {
  const active = habits.filter((h) => !h.archived);
  const dates = getLastNDays(todayStr, 90);
  const gapLengths: number[] = [];

  for (const h of active) {
    const agg = aggregateLogsByDate(logs, h.id);
    const createdStr = effectiveDate(new Date(h.createdAt), cutoffHour);
    let currentGap = 0;
    let sawAlive = false;

    for (const d of dates) {
      if (d < createdStr) continue;
      const status = dayStatus(h, d, logs, freezeUses, agg, reviveUses);
      if (isStreakAliveStatus(status)) {
        if (currentGap > 0 && sawAlive) {
          gapLengths.push(currentGap);
        }
        currentGap = 0;
        sawAlive = true;
      } else if (sawAlive) {
        currentGap += 1;
      }
    }
  }

  if (gapLengths.length === 0) {
    return { avgDays: null, recoveries: 0 };
  }

  const total = gapLengths.reduce((a, b) => a + b, 0);
  return {
    avgDays: Math.round((total / gapLengths.length) * 10) / 10,
    recoveries: gapLengths.length,
  };
}

export function computeWeekdayPattern(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  reviveUses: ReviveUse[],
  todayStr: string,
  weekStartsOn: 0 | 1,
  cutoffHour: number
): { points: WeekdayPoint[]; predictiveWarning: string | null } {
  const active = habits.filter((h) => !h.archived);
  const aggMap = new Map(active.map((h) => [h.id, aggregateLogsByDate(logs, h.id)]));
  const dates = getLastNDays(todayStr, 90);

  const possible = [0, 0, 0, 0, 0, 0, 0];
  const hits = [0, 0, 0, 0, 0, 0, 0];
  const daySets = Array.from({ length: 7 }, () => new Set<string>());

  for (const d of dates) {
    const wd = getDay(parseLocalDate(d));
    for (const h of active) {
      const createdStr = effectiveDate(new Date(h.createdAt), cutoffHour);
      if (d < createdStr) continue;
      possible[wd] += 1;
      daySets[wd].add(d);
      const status = dayStatus(h, d, logs, freezeUses, aggMap.get(h.id), reviveUses);
      if (isStreakAliveStatus(status)) hits[wd] += 1;
    }
  }

  const order =
    weekStartsOn === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];

  const points: WeekdayPoint[] = order.map((wd) => {
    const p = possible[wd];
    const hitRatePct = p > 0 ? Math.round((hits[wd] / p) * 100) : 0;
    return {
      dayIndex: wd,
      label: SHORT_WEEKDAYS[wd],
      fullName: FULL_WEEKDAYS[wd],
      hitRatePct,
      missRatePct: p > 0 ? 100 - hitRatePct : 0,
      sampleDays: daySets[wd].size,
    };
  });

  // Predictive warning only when sampleDays >= 4 and missRatePct >= 50
  const eligibleWeak = points
    .filter((pt) => pt.sampleDays >= 4 && pt.missRatePct >= 50)
    .sort((a, b) => b.missRatePct - a.missRatePct);

  const weakest = eligibleWeak[0];
  const predictiveWarning = weakest
    ? `${weakest.fullName}s have a ${weakest.missRatePct}% miss rate — consider a lighter minimum day.`
    : null;

  return { points, predictiveWarning };
}

export function computeVolumeTrend(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  todayStr: string,
  weeks: number,
  weekStartsOn: 0 | 1,
  cutoffHour: number
): VolumeTrendPoint[] {
  const bars = computeWeeklyBars(
    habits,
    logs,
    freezeUses,
    todayStr,
    weeks,
    weekStartsOn,
    cutoffHour
  );
  const n = bars.length;
  if (n === 0) return [];

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;

  for (let i = 0; i < n; i++) {
    const y = bars[i].completedHabits;
    sumX += i;
    sumY += y;
    sumXY += i * y;
    sumXX += i * i;
  }

  const denom = n * sumXX - sumX * sumX;
  const slope = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
  const intercept = (sumY - slope * sumX) / n;

  return bars.map((b, i) => ({
    label: b.label,
    completedHabits: b.completedHabits,
    trend: Math.max(0, Math.round((intercept + slope * i) * 10) / 10),
  }));
}

export function computeGoalStability(goalHistory: GoalHistoryEntry[]): GoalStabilityStats {
  const sorted = [...goalHistory].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0
  );
  const rampUps = sorted.filter((g) => g.reason === 'ramp_up').length;
  const rampDowns = sorted.filter((g) => g.reason === 'ramp_down').length;

  let reversals = 0;
  const spans: number[] = [];
  const lastByHabit = new Map<string, GoalHistoryEntry>();

  for (const entry of sorted) {
    const prev = lastByHabit.get(entry.habitId);
    if (prev) {
      spans.push(Math.max(1, daysBetweenLocal(prev.date, entry.date)));
      if (prev.reason === 'ramp_up' && entry.reason === 'ramp_down') {
        reversals += 1;
      }
    }
    lastByHabit.set(entry.habitId, entry);
  }

  const avgDaysAtLevel =
    spans.length > 0
      ? Math.round((spans.reduce((a, b) => a + b, 0) / spans.length) * 10) / 10
      : null;

  return {
    totalChanges: sorted.length,
    rampUps,
    rampDowns,
    reversalRatePct: rampUps > 0 ? Math.round((reversals / rampUps) * 100) : 0,
    avgDaysAtLevel,
  };
}

export function computeStreakBreakAnalysis(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  reviveUses: ReviveUse[],
  todayStr: string,
  cutoffHour: number
): StreakBreakStats {
  const active = habits.filter((h) => !h.archived);
  const dates = getLastNDays(todayStr, 90);
  let totalBreaks = 0;
  let minHitBeforeBreak = 0;
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];

  for (const h of active) {
    const agg = aggregateLogsByDate(logs, h.id);
    const createdStr = effectiveDate(new Date(h.createdAt), cutoffHour);

    for (let i = 1; i < dates.length; i++) {
      const prevDate = dates[i - 1];
      const currDate = dates[i];
      if (prevDate < createdStr || currDate >= todayStr) continue;

      const prevStatus = dayStatus(h, prevDate, logs, freezeUses, agg, reviveUses);
      const currStatus = dayStatus(h, currDate, logs, freezeUses, agg, reviveUses);

      if (isStreakAliveStatus(prevStatus) && currStatus === 'missed') {
        totalBreaks += 1;
        weekdayCounts[getDay(parseLocalDate(currDate))] += 1;
        if (prevStatus === 'minimum_hit') minHitBeforeBreak += 1;
      }
    }
  }

  let topWd: number | null = null;
  let topCount = 0;
  for (let i = 0; i < 7; i++) {
    if (weekdayCounts[i] > topCount) {
      topCount = weekdayCounts[i];
      topWd = i;
    }
  }

  return {
    totalBreaks,
    topBreakWeekday: topWd !== null ? FULL_WEEKDAYS[topWd] : null,
    minimumHitBeforeBreakPct:
      totalBreaks > 0 ? Math.round((minHitBeforeBreak / totalBreaks) * 100) : 0,
  };
}

export function computeLogTimeDistribution(logs: HabitLog[]): LogTimeStats {
  const counts = {
    Morning: 0,
    Afternoon: 0,
    Evening: 0,
    'Late Night': 0,
  };

  for (const log of logs) {
    const hour = new Date(log.createdAt).getHours();
    if (hour >= 5 && hour < 12) counts.Morning += 1;
    else if (hour >= 12 && hour < 17) counts.Afternoon += 1;
    else if (hour >= 17 && hour < 22) counts.Evening += 1;
    else counts['Late Night'] += 1;
  }

  const buckets = (Object.keys(counts) as Array<keyof typeof counts>).map(
    (label) => ({
      label,
      count: counts[label],
    })
  );

  const sorted = [...buckets].sort((a, b) => b.count - a.count);
  const peakBucket = sorted[0] && sorted[0].count > 0 ? sorted[0].label : null;

  return { peakBucket, buckets };
}

export function computeCrossHabitInsights(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  reviveUses: ReviveUse[],
  todayStr: string,
  cutoffHour: number,
  minSampleDays = 14
): CrossHabitInsights {
  const active = habits.filter((h) => !h.archived);
  if (active.length < 2) {
    return {
      ready: false,
      sharedDays: 0,
      minSampleDays,
      canaryHabitName: null,
    };
  }

  const aggMap = new Map(active.map((h) => [h.id, aggregateLogsByDate(logs, h.id)]));
  const dates = getLastNDays(todayStr, 90);
  const missCounts = new Map<string, number>();
  let sharedDays = 0;

  for (const d of dates) {
    if (d >= todayStr) continue;
    const eligible = active.filter(
      (h) => effectiveDate(new Date(h.createdAt), cutoffHour) <= d
    );
    if (eligible.length < 2) continue;

    sharedDays += 1;
    const missed = eligible.filter(
      (h) =>
        !isStreakAliveStatus(
          dayStatus(h, d, logs, freezeUses, aggMap.get(h.id), reviveUses)
        )
    );
    if (missed.length > 0 && missed.length < eligible.length) {
      for (const m of missed) {
        missCounts.set(m.name, (missCounts.get(m.name) ?? 0) + 1);
      }
    }
  }

  if (sharedDays < minSampleDays) {
    return {
      ready: false,
      sharedDays,
      minSampleDays,
      canaryHabitName: null,
    };
  }

  let canaryHabitName: string | null = null;
  let maxMisses = 0;
  for (const [name, count] of missCounts.entries()) {
    if (count > maxMisses) {
      maxMisses = count;
      canaryHabitName = name;
    }
  }

  return {
    ready: true,
    sharedDays,
    minSampleDays,
    canaryHabitName,
  };
}

export function computeWeeklyReview(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  reviveUses: ReviveUse[],
  todayStr: string,
  weekStartsOn: 0 | 1,
  cutoffHour: number
): WeeklyReviewStats {
  const consistencyPct = computeWindowGoalHitRate(
    habits,
    logs,
    freezeUses,
    reviveUses,
    todayStr,
    7,
    cutoffHour
  );

  const bars = computeWeeklyBars(
    habits,
    logs,
    freezeUses,
    todayStr,
    2,
    weekStartsOn,
    cutoffHour
  );
  const prevWeek = bars[0]?.completedHabits ?? 0;
  const thisWeek = bars[1]?.completedHabits ?? 0;
  const volumeDeltaPct =
    prevWeek > 0 ? Math.round(((thisWeek - prevWeek) / prevWeek) * 100) : null;

  const { points } = computeWeekdayPattern(
    habits,
    logs,
    freezeUses,
    reviveUses,
    todayStr,
    weekStartsOn,
    cutoffHour
  );
  const withSamples = points.filter((p) => p.sampleDays > 0);
  const weakest = withSamples.sort((a, b) => a.hitRatePct - b.hitRatePct)[0];

  return {
    consistencyPct,
    volumeDeltaPct,
    weakestDay: weakest ? weakest.fullName : null,
  };
}

export function computeMonthlyReport(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  reviveUses: ReviveUse[],
  todayStr: string,
  cutoffHour: number
): MonthlyReportStats {
  const active = habits.filter((h) => !h.archived);
  const todayDate = parseLocalDate(todayStr);
  const thisStart = formatLocalDate(startOfMonth(todayDate));
  const lastMonthDate = subMonths(todayDate, 1);
  const lastStart = formatLocalDate(startOfMonth(lastMonthDate));
  const lastEnd = addDaysLocal(thisStart, -1);

  const aggMap = new Map(active.map((h) => [h.id, aggregateLogsByDate(logs, h.id)]));

  const calcRangeRate = (start: string, end: string) => {
    const daysCount = Math.max(0, daysBetweenLocal(start, end) + 1);
    let possible = 0;
    let alive = 0;
    for (let i = 0; i < daysCount; i++) {
      const d = addDaysLocal(start, i);
      for (const h of active) {
        const createdStr = effectiveDate(new Date(h.createdAt), cutoffHour);
        if (d < createdStr) continue;
        possible += 1;
        if (
          isStreakAliveStatus(
            dayStatus(h, d, logs, freezeUses, aggMap.get(h.id), reviveUses)
          )
        ) {
          alive += 1;
        }
      }
    }
    return { possible, pct: possible > 0 ? Math.round((alive / possible) * 100) : 0 };
  };

  const thisRes = calcRangeRate(thisStart, todayStr);
  const lastRes = calcRangeRate(lastStart, lastEnd);
  const logsThisMonth = logs.filter(
    (l) => l.date >= thisStart && l.date <= todayStr
  ).length;

  return {
    thisMonthPct: thisRes.pct,
    lastMonthPct: lastRes.possible > 0 ? lastRes.pct : null,
    deltaPct: lastRes.possible > 0 ? thisRes.pct - lastRes.pct : null,
    logsThisMonth,
  };
}

export function formatMonthTitle(todayStr: string): string {
  return format(parseLocalDate(todayStr), 'MMMM yyyy');
}
