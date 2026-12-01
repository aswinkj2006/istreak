import { describe, expect, it } from 'vitest';
import type { GoalHistoryEntry, Habit, HabitLog } from '../../types/habit';
import { evaluateAdaptiveGoal } from '../adaptiveGoals';

const baseHabit: Habit = {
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
  createdAt: 1000,
  archived: false,
};

function makeLog(date: string, value: number, goalAtTime = 2): HabitLog {
  return {
    id: `log-${date}`,
    habitId: 'h1',
    date,
    value,
    goalAtTime,
    createdAt: 1000,
  };
}

describe('adaptiveGoals logic', () => {
  it('ramps up when goal_hit >= hitDaysRequired in windowDays', () => {
    const logs: HabitLog[] = [
      makeLog('2026-11-25', 2),
      makeLog('2026-11-26', 2),
      makeLog('2026-11-27', 2),
      makeLog('2026-11-28', 2),
      makeLog('2026-11-29', 2),
    ];

    const res = evaluateAdaptiveGoal(baseHabit, '2026-12-01', logs, [], []);
    expect(res).toEqual({ shouldChange: true, newGoal: 3, reason: 'ramp_up' });
  });

  it('caps ramp up at maxGoal', () => {
    const atMax = { ...baseHabit, currentGoal: 3 };
    const logs: HabitLog[] = [
      makeLog('2026-11-25', 3, 3),
      makeLog('2026-11-26', 3, 3),
      makeLog('2026-11-27', 3, 3),
      makeLog('2026-11-28', 3, 3),
      makeLog('2026-11-29', 3, 3),
    ];

    const res = evaluateAdaptiveGoal(atMax, '2026-12-01', logs, [], []);
    expect(res).toEqual({ shouldChange: false, newGoal: 3, reason: null });
  });

  it('ramps down when missed days >= missDaysTrigger, floored at minGoal', () => {
    const logs: HabitLog[] = [
      makeLog('2026-11-25', 2),
      makeLog('2026-11-26', 2),
      makeLog('2026-11-27', 2),
      makeLog('2026-11-28', 2),
      makeLog('2026-11-29', 2),
    ];
    // Wait: Nov 30 and Dec 1 are missed (2 missed in last 7 days),
    // while 5 days hit -> ramp_up takes precedence if >= 5 hits.
    // Test with only 3 hits and 4 misses:
    const fewerHits = logs.slice(0, 3);
    const res = evaluateAdaptiveGoal(baseHabit, '2026-12-01', fewerHits, [], []);
    expect(res).toEqual({ shouldChange: true, newGoal: 1, reason: 'ramp_down' });
  });

  it('does NOT count minimum_hit toward missDaysTrigger', () => {
    const logs: HabitLog[] = [
      makeLog('2026-11-25', 1), // minimum_hit
      makeLog('2026-11-26', 1), // minimum_hit
      makeLog('2026-11-27', 1), // minimum_hit
      makeLog('2026-11-28', 1), // minimum_hit
      makeLog('2026-11-29', 1), // minimum_hit
      makeLog('2026-11-30', 1), // minimum_hit
      // Only 1 true miss on Dec 1 (< 2 missDaysTrigger)
    ];

    const res = evaluateAdaptiveGoal(baseHabit, '2026-12-01', logs, [], []);
    expect(res).toEqual({ shouldChange: false, newGoal: 2, reason: null });
  });

  it('respects cooldown windowDays after any goal change', () => {
    const logs: HabitLog[] = [
      makeLog('2026-11-25', 2),
      makeLog('2026-11-26', 2),
      makeLog('2026-11-27', 2),
      makeLog('2026-11-28', 2),
      makeLog('2026-11-29', 2),
    ];
    const history: GoalHistoryEntry[] = [
      {
        id: 'g1',
        habitId: 'h1',
        date: '2026-11-27', // 4 days before 2026-12-01 (< 7 windowDays)
        oldGoal: 1,
        newGoal: 2,
        reason: 'ramp_up',
      },
    ];

    const blocked = evaluateAdaptiveGoal(baseHabit, '2026-12-01', logs, [], history);
    expect(blocked).toEqual({ shouldChange: false, newGoal: 2, reason: null });

    // After 7 days (2026-12-04), cooldown has passed; Nov 28..Dec 4 has 5 misses -> ramps down
    const allowed = evaluateAdaptiveGoal(baseHabit, '2026-12-04', logs, [], history);
    expect(allowed).toEqual({ shouldChange: true, newGoal: 1, reason: 'ramp_down' });
  });
});
