import { describe, expect, it } from 'vitest';
import type { Habit, HabitLog } from '../../types/habit';
import { processRollover } from '../rollover';

const baseHabit: Habit = {
  id: 'h1',
  name: 'DSA Practice',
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
  freezesAvailable: 1,
  createdAt: new Date(2026, 10, 20, 10, 0, 0).getTime(),
  archived: false,
};

function makeLog(date: string, value: number): HabitLog {
  return {
    id: `l-${date}`,
    habitId: 'h1',
    date,
    value,
    goalAtTime: 1,
    createdAt: 1000,
  };
}

describe('rollover logic', () => {
  it('auto-consumes a freeze on a missed past day', () => {
    let seq = 0;
    const result = processRollover(
      [baseHabit],
      [],
      [],
      [],
      '2026-11-29',
      '2026-12-01',
      4,
      () => `id-${++seq}`
    );

    expect(result.newFreezeUses).toEqual([
      { id: 'id-1', habitId: 'h1', date: '2026-11-30' },
    ]);
    expect(result.updatedHabits[0].freezesAvailable).toBe(0);
    expect(result.nextLastRolloverDate).toBe('2026-11-30');
  });

  it('earns a freeze at 7-day streak and triggers adaptive goal ramp-up', () => {
    const habitNoFreeze = { ...baseHabit, freezesAvailable: 0 };
    const logs: HabitLog[] = [
      makeLog('2026-11-24', 1),
      makeLog('2026-11-25', 1),
      makeLog('2026-11-26', 1),
      makeLog('2026-11-27', 1),
      makeLog('2026-11-28', 1),
      makeLog('2026-11-29', 1),
      makeLog('2026-11-30', 1),
    ];

    let seq = 0;
    const result = processRollover(
      [habitNoFreeze],
      logs,
      [],
      [],
      '2026-11-29',
      '2026-12-01',
      4,
      () => `id-${++seq}`
    );

    expect(result.updatedHabits[0].freezesAvailable).toBe(1);
    expect(result.updatedHabits[0].currentGoal).toBe(2);
    expect(result.newGoalHistory).toEqual([
      {
        id: 'id-1',
        habitId: 'h1',
        date: '2026-11-30',
        oldGoal: 1,
        newGoal: 2,
        reason: 'ramp_up',
      },
    ]);
    expect(result.notifications).toHaveLength(1);
  });

  it('is idempotent when lastRolloverDate is already yesterday', () => {
    const result = processRollover(
      [baseHabit],
      [],
      [],
      [],
      '2026-11-30',
      '2026-12-01',
      4
    );
    expect(result.updatedHabits).toHaveLength(0);
    expect(result.newFreezeUses).toHaveLength(0);
    expect(result.newGoalHistory).toHaveLength(0);
  });
});
