import { describe, expect, it } from 'vitest';
import type { Habit, HabitLog, ReviveUse } from '../../types/habit';
import {
  computeOverallStreak,
  computeRevivalBonus,
  computeWeeklyStreakDays,
  detectBrokenStreak,
  getRevivalSubtaskTargets,
  getRevivalTargetForHabit,
  isRevivalGoalMetToday,
} from '../revival';
import { currentStreak } from '../streaks';

const dsaHabit: Habit = {
  id: 'dsa-1',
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
  createdAt: new Date(2026, 10, 20, 10, 0, 0).getTime(),
  archived: false,
};

const calHabit: Habit = {
  ...dsaHabit,
  id: 'cal-1',
  name: 'Calisthenics',
  unitLabel: 'workouts',
  cycle: [
    {
      id: 'pushups',
      name: 'Pushups',
      unitLabel: 'reps',
      currentGoal: 10,
      step: 5,
      minGoal: 5,
      maxGoal: 60,
      minimumDayValue: 5,
      rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
      rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
    },
    {
      id: 'planks',
      name: 'Planks',
      unitLabel: 'sec',
      currentGoal: 30,
      step: 15,
      minGoal: 20,
      maxGoal: 180,
      minimumDayValue: 15,
      rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
      rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
    },
  ],
};

describe('revival, overall, and weekly streak logic', () => {
  it('computes revival bonus scaling capped at 5 days', () => {
    expect(computeRevivalBonus('problems', 'count', 1)).toBe(1);
    expect(computeRevivalBonus('problems', 'count', 2)).toBe(2);
    expect(computeRevivalBonus('problems', 'count', 5)).toBe(5);
    expect(computeRevivalBonus('minutes', 'duration', 3)).toBe(30);
    expect(computeRevivalBonus('minutes', 'duration', 5)).toBe(50);
    expect(computeRevivalBonus('reps', 'count', 3)).toBe(6);
    expect(computeRevivalBonus('sec', 'count', 2)).toBe(20);
  });

  it('detects broken streak and restores it once revival target is met', () => {
    const logs: HabitLog[] = [
      { id: '1', habitId: 'dsa-1', date: '2026-11-27', value: 2, goalAtTime: 2, createdAt: 1 },
      { id: '2', habitId: 'dsa-1', date: '2026-11-28', value: 2, goalAtTime: 2, createdAt: 1 },
      // Missed Nov 29 & Nov 30 (2 days)
    ];

    const broken = detectBrokenStreak(dsaHabit, '2026-12-01', logs, [], [], 4);
    expect(broken).toEqual({
      previousStreak: 2,
      daysMissed: 2,
      cappedDays: 2,
      missedDates: ['2026-11-29', '2026-11-30'],
    });
    expect(getRevivalTargetForHabit(dsaHabit, 2)).toBe(4); // 2 + 2

    const todayLogs: HabitLog[] = [
      ...logs,
      { id: '3', habitId: 'dsa-1', date: '2026-12-01', value: 4, goalAtTime: 2, createdAt: 2 },
    ];
    expect(isRevivalGoalMetToday(dsaHabit, '2026-12-01', todayLogs, 2)).toBe(true);

    const revives: ReviveUse[] = broken!.missedDates.map((d, i) => ({
      id: `r-${i}`,
      habitId: 'dsa-1',
      date: d,
    }));
    const restored = currentStreak(dsaHabit, '2026-12-01', todayLogs, [], revives);
    expect(restored.streak).toBe(5); // Nov 27, 28, 29(revived), 30(revived), Dec 1
  });

  it('computes Calisthenics subtask revival targets', () => {
    const targets = getRevivalSubtaskTargets(calHabit, 2);
    expect(targets.pushups).toBe(14); // 10 + 2*2
    expect(targets.planks).toBe(50); // 30 + 10*2
  });

  it('computes overall streak and weekly streak days', () => {
    const logs: HabitLog[] = [
      { id: '1', habitId: 'dsa-1', date: '2026-11-30', value: 2, goalAtTime: 2, createdAt: 1 },
      { id: '2', habitId: 'dsa-1', date: '2026-12-01', value: 2, goalAtTime: 2, createdAt: 1 },
    ];
    const overall = computeOverallStreak([dsaHabit], '2026-12-01', logs, [], [], 4);
    expect(overall).toEqual({ streak: 2, atRisk: false, todayAllKept: true });

    const weekly = computeWeeklyStreakDays([dsaHabit], '2026-12-01', logs, [], [], 1, 4);
    // Dec 1, 2026 is Tuesday -> Mon Nov 30 + Tue Dec 1 both kept = 2/2 elapsed
    expect(weekly.keptDays).toBe(2);
    expect(weekly.totalDaysElapsed).toBe(2);
    expect(weekly.days).toHaveLength(7);
  });
});
