import { describe, expect, it } from 'vitest';
import type { FreezeUse, Habit, HabitLog } from '../../types/habit';
import {
  currentStreak,
  dayStatus,
  freezesEarnedForStreak,
  longestStreak,
  personalRecord,
  totalVolume,
  tryConsumeFreeze,
} from '../streaks';

const baseHabit: Habit = {
  id: 'h1',
  name: 'Pushups',
  icon: 'dumbbell',
  color: '#10B981',
  unitLabel: 'pushups',
  type: 'count',
  startGoal: 10,
  currentGoal: 10,
  step: 5,
  minGoal: 5,
  maxGoal: 50,
  minimumDayValue: 5,
  rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
  rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
  freezesAvailable: 1,
  createdAt: 1000,
  archived: false,
};

function makeLog(date: string, value: number, goalAtTime = 10, createdAt = 1000): HabitLog {
  return {
    id: `log-${date}-${createdAt}`,
    habitId: 'h1',
    date,
    value,
    goalAtTime,
    createdAt,
  };
}

describe('streaks logic', () => {
  it('classifies dayStatus as goal_hit, minimum_hit, frozen, or missed', () => {
    const logs: HabitLog[] = [
      makeLog('2026-12-01', 10),
      makeLog('2026-12-02', 6),
      makeLog('2026-12-03', 3),
    ];
    const freezes: FreezeUse[] = [{ id: 'f1', habitId: 'h1', date: '2026-12-04' }];

    expect(dayStatus(baseHabit, '2026-12-01', logs, freezes)).toBe('goal_hit');
    expect(dayStatus(baseHabit, '2026-12-02', logs, freezes)).toBe('minimum_hit');
    expect(dayStatus(baseHabit, '2026-12-03', logs, freezes)).toBe('missed');
    expect(dayStatus(baseHabit, '2026-12-04', logs, freezes)).toBe('frozen');
    expect(dayStatus(baseHabit, '2026-12-05', logs, freezes)).toBe('missed');
  });

  it('aggregates multiple logs on the same day', () => {
    const logs: HabitLog[] = [
      makeLog('2026-12-01', 5, 10, 1000),
      makeLog('2026-12-01', 5, 10, 2000),
    ];
    expect(dayStatus(baseHabit, '2026-12-01', logs, [])).toBe('goal_hit');
  });

  it('counts currentStreak across goal_hit, minimum_hit, and frozen days', () => {
    const logs: HabitLog[] = [
      makeLog('2026-11-28', 10),
      makeLog('2026-11-29', 5), // minimum_hit
      // 2026-11-30 frozen
      makeLog('2026-12-01', 12),
    ];
    const freezes: FreezeUse[] = [{ id: 'f1', habitId: 'h1', date: '2026-11-30' }];

    const res = currentStreak(baseHabit, '2026-12-01', logs, freezes);
    expect(res).toEqual({ streak: 4, atRisk: false, todayStatus: 'goal_hit' });
  });

  it('marks streak as atRisk when today is not logged yet but yesterday had a streak', () => {
    const logs: HabitLog[] = [
      makeLog('2026-11-29', 10),
      makeLog('2026-11-30', 10),
    ];

    const res = currentStreak(baseHabit, '2026-12-01', logs, []);
    expect(res).toEqual({ streak: 2, atRisk: true, todayStatus: 'missed' });
  });

  it('computes longestStreak, totalVolume, and personalRecord', () => {
    const logs: HabitLog[] = [
      makeLog('2026-11-20', 10),
      makeLog('2026-11-21', 15),
      makeLog('2026-11-22', 20),
      // gap on Nov 23
      makeLog('2026-11-24', 8, 10, 1000),
      makeLog('2026-11-24', 17, 10, 2000), // 25 total on Nov 24
    ];

    expect(longestStreak(baseHabit, '2026-12-01', logs, [])).toBe(3);
    expect(totalVolume('h1', logs)).toBe(70);
    expect(personalRecord('h1', logs)).toBe(25);
  });

  it('earns 1 freeze per 7 days capped at 2 and consumes on missed day', () => {
    expect(freezesEarnedForStreak(6)).toBe(0);
    expect(freezesEarnedForStreak(7)).toBe(1);
    expect(freezesEarnedForStreak(14)).toBe(2);
    expect(freezesEarnedForStreak(30)).toBe(2);

    const consumed = tryConsumeFreeze(baseHabit, '2026-12-01', [], []);
    expect(consumed).toEqual({ consumed: true, nextFreezesAvailable: 0 });

    const notConsumed = tryConsumeFreeze(
      { ...baseHabit, freezesAvailable: 0 },
      '2026-12-01',
      [],
      []
    );
    expect(notConsumed).toEqual({ consumed: false, nextFreezesAvailable: 0 });
  });
});
