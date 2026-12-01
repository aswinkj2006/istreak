import { describe, expect, it } from 'vitest';
import type { Habit, HabitLog } from '../../types/habit';
import { buildInsightsPayload } from '../insightsSummary';

const habit: Habit = {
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
  createdAt: new Date(2026, 10, 28, 10, 0, 0).getTime(),
  archived: false,
};

describe('insightsSummary logic', () => {
  it('summarizes 30-day stats and weekday averages without raw logs', () => {
    const logs: HabitLog[] = [
      {
        id: 'l1',
        habitId: 'h1',
        date: '2026-11-30',
        value: 2,
        goalAtTime: 2,
        note: 'Private note should not be sent',
        createdAt: 1000,
      },
      {
        id: 'l2',
        habitId: 'h1',
        date: '2026-12-01',
        value: 1,
        goalAtTime: 2,
        createdAt: 1000,
      },
    ];

    const payload = buildInsightsPayload([habit], logs, [], [], '2026-12-01', 4);
    expect(payload.habits).toHaveLength(1);
    const summary = payload.habits[0];
    expect(summary.last30DaysSummary).toEqual({
      activeDays: 4, // Nov 28, 29, 30, Dec 1
      goalHitDays: 1,
      minimumHitDays: 1,
      frozenDays: 0,
      missedDays: 2,
      totalVolume: 3,
    });
    expect(summary.weekdayAverages.Mon).toBe(2);
    expect(summary.weekdayAverages.Tue).toBe(1);
    expect(JSON.stringify(payload)).not.toContain('Private note');
  });
});
