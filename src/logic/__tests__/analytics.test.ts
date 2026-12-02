import { describe, expect, it } from 'vitest';
import type { GoalHistoryEntry, Habit, HabitLog } from '../../types/habit';
import {
  computeConsistencyRates,
  computeCrossHabitInsights,
  computeGoalAttainmentPct,
  computeGoalStability,
  computeLogTimeDistribution,
  computeRecoveryTime,
  computeVolumeTrend,
  computeWeekdayPattern,
} from '../analytics';

const habitA: Habit = {
  id: 'h1',
  name: 'DSA Practice',
  icon: 'code',
  color: '#6366F1',
  unitLabel: 'problems',
  type: 'count',
  startGoal: 1,
  currentGoal: 2,
  step: 1,
  minGoal: 1,
  maxGoal: 3,
  minimumDayValue: 1,
  rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
  rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
  freezesAvailable: 0,
  createdAt: new Date(2026, 10, 1, 10, 0, 0).getTime(),
  archived: false,
};

const habitB: Habit = {
  ...habitA,
  id: 'h2',
  name: 'Calisthenics',
  unitLabel: 'reps',
};

describe('analytics engine', () => {
  it('computes 7/30/90d consistency and goal attainment', () => {
    const logs: HabitLog[] = [
      { id: '1', habitId: 'h1', date: '2026-11-30', value: 4, goalAtTime: 2, createdAt: 1000 },
      { id: '2', habitId: 'h1', date: '2026-12-01', value: 2, goalAtTime: 2, createdAt: 1000 },
    ];
    const rates = computeConsistencyRates([habitA], logs, [], [], '2026-12-01', 4);
    expect(rates.d7).toBe(Math.round((2 / 7) * 100));

    const attainment = computeGoalAttainmentPct([habitA], logs, '2026-12-01', 30);
    // (4/2 + 2/2) / 2 = 1.5 -> 150%
    expect(attainment).toBe(150);
  });

  it('computes recovery time after missed days', () => {
    const logs: HabitLog[] = [
      { id: '1', habitId: 'h1', date: '2026-11-26', value: 2, goalAtTime: 2, createdAt: 1000 },
      // Nov 27, 28 missed (2 days)
      { id: '2', habitId: 'h1', date: '2026-11-29', value: 2, goalAtTime: 2, createdAt: 1000 },
    ];
    const rec = computeRecoveryTime([habitA], logs, [], [], '2026-12-01', 4);
    expect(rec).toEqual({ avgDays: 2, recoveries: 1 });
  });

  it('computes weekday pattern, volume trend, goal stability, and log time buckets', () => {
    const morning = new Date(2026, 11, 1, 8, 30, 0).getTime();
    const logs: HabitLog[] = [
      { id: '1', habitId: 'h1', date: '2026-12-01', value: 2, goalAtTime: 2, createdAt: morning },
    ];
    const { points } = computeWeekdayPattern([habitA], logs, [], [], '2026-12-01', 1, 4);
    expect(points).toHaveLength(7);

    const trend = computeVolumeTrend([habitA], logs, [], '2026-12-01', 4, 1, 4);
    expect(trend).toHaveLength(4);

    const history: GoalHistoryEntry[] = [
      { id: 'g1', habitId: 'h1', date: '2026-11-10', oldGoal: 1, newGoal: 2, reason: 'ramp_up' },
      { id: 'g2', habitId: 'h1', date: '2026-11-20', oldGoal: 2, newGoal: 1, reason: 'ramp_down' },
    ];
    const stability = computeGoalStability(history);
    expect(stability.reversalRatePct).toBe(100);
    expect(stability.avgDaysAtLevel).toBe(10);

    const timeDist = computeLogTimeDistribution(logs);
    expect(timeDist.peakBucket).toBe('Morning');
  });

  it('gates cross-habit insights behind minimum sample size', () => {
    const cross = computeCrossHabitInsights(
      [habitA, habitB],
      [],
      [],
      [],
      '2026-12-01',
      4,
      14
    );
    expect(cross.ready).toBe(true); // created Nov 1 -> 30 shared days >= 14
  });
});
