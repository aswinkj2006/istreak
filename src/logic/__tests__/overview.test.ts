import { describe, expect, it } from 'vitest';
import type { Habit, HabitLog } from '../../types/habit';
import {
  computeCombinedHeatmap,
  computeConsistencyPercentage,
  computeMonthlyBars,
  computeWeeklyBars,
} from '../overview';

const habit1: Habit = {
  id: 'h1',
  name: 'DSA',
  icon: 'code',
  color: '#6366F1',
  unitLabel: 'problems',
  type: 'count',
  startGoal: 1,
  currentGoal: 1,
  step: 1,
  minGoal: 1,
  maxGoal: 3,
  minimumDayValue: 1,
  rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
  rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
  freezesAvailable: 0,
  createdAt: new Date(2026, 10, 25, 10, 0, 0).getTime(),
  archived: false,
};

describe('overview analytics logic', () => {
  it('computes consistency percentage over eligible days', () => {
    const logs: HabitLog[] = [
      { id: '1', habitId: 'h1', date: '2026-11-29', value: 1, goalAtTime: 1, createdAt: 1000 },
      { id: '2', habitId: 'h1', date: '2026-11-30', value: 1, goalAtTime: 1, createdAt: 1000 },
      { id: '3', habitId: 'h1', date: '2026-12-01', value: 1, goalAtTime: 1, createdAt: 1000 },
    ];
    // Eligible days: Nov 25..Dec 1 = 7 days. 3 completed -> Math.round(3/7 * 100) = 43%
    const pct = computeConsistencyPercentage([habit1], logs, [], '2026-12-01', 30, 4);
    expect(pct).toBe(43);
  });

  it('produces 84 cells for combined 12-week heatmap', () => {
    const cells = computeCombinedHeatmap([habit1], [], [], '2026-12-01', 1, 4);
    expect(cells).toHaveLength(84);
    const todayCell = cells.find((c) => c.date === '2026-12-01');
    expect(todayCell?.isFuture).toBe(false);
    expect(todayCell?.activeCount).toBe(1);
  });

  it('produces weekly and monthly bar series', () => {
    const logs: HabitLog[] = [
      { id: '1', habitId: 'h1', date: '2026-12-01', value: 1, goalAtTime: 1, createdAt: 1000 },
    ];
    const weekly = computeWeeklyBars([habit1], logs, [], '2026-12-01', 4, 1, 4);
    expect(weekly).toHaveLength(4);
    expect(weekly[3].completedHabits).toBe(1);

    const monthly = computeMonthlyBars([habit1], logs, [], '2026-12-01', 3, 4);
    expect(monthly).toHaveLength(3);
    expect(monthly[2].completedHabits).toBe(1);
  });
});
