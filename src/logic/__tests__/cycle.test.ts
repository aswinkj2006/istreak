import { describe, expect, it } from 'vitest';
import type { Habit, HabitLog } from '../../types/habit';
import {
  evaluateCycleSubtasksOnRollover,
  getParentCycleDayStatus,
  getSubtaskVariantName,
} from '../cycle';

const calisthenicsHabit: Habit = {
  id: 'fit-1',
  name: 'Calisthenics',
  icon: 'dumbbell',
  color: '#10B981',
  unitLabel: 'workouts',
  type: 'count',
  startGoal: 5,
  currentGoal: 5,
  step: 1,
  minGoal: 5,
  maxGoal: 5,
  minimumDayValue: 1,
  rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
  rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
  freezesAvailable: 0,
  createdAt: 1000,
  archived: false,
  cycle: [
    {
      id: 'cal-pushups',
      name: 'Pushups',
      unitLabel: 'reps',
      currentGoal: 10,
      step: 5,
      minGoal: 5,
      maxGoal: 60,
      minimumDayValue: 5,
      rampUpRule: { hitDaysRequired: 3, windowDays: 5 },
      rampDownRule: { missDaysTrigger: 2, windowDays: 5 },
    },
    {
      id: 'cal-abs',
      name: 'Ab Workout',
      unitLabel: 'reps',
      currentGoal: 15,
      step: 5,
      minGoal: 10,
      maxGoal: 50,
      minimumDayValue: 5,
      rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
      rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
      variants: ['Bicycle Crunches', 'Leg Raises', 'Hollow Hold'],
    },
  ],
};

describe('subtask cycle logic', () => {
  it('rotates Ab Workout variants across consecutive calendar days', () => {
    const abs = calisthenicsHabit.cycle![1];
    const v1 = getSubtaskVariantName(abs, '2026-12-01');
    const v2 = getSubtaskVariantName(abs, '2026-12-02');
    const v3 = getSubtaskVariantName(abs, '2026-12-03');
    expect(new Set([v1, v2, v3]).size).toBe(3);
  });

  it('computes parent dayStatus as goal_hit only when all subtasks hit goal, else minimum_hit', () => {
    const partialLogs: HabitLog[] = [
      {
        id: 'l1',
        habitId: 'fit-1',
        date: '2026-12-01',
        value: 10,
        goalAtTime: 10,
        createdAt: 1000,
        cycleExerciseId: 'cal-pushups',
      },
    ];
    expect(getParentCycleDayStatus(calisthenicsHabit, '2026-12-01', partialLogs, [])).toBe(
      'minimum_hit'
    );

    const fullLogs: HabitLog[] = [
      ...partialLogs,
      {
        id: 'l2',
        habitId: 'fit-1',
        date: '2026-12-01',
        value: 15,
        goalAtTime: 15,
        createdAt: 1001,
        cycleExerciseId: 'cal-abs',
      },
    ];
    expect(getParentCycleDayStatus(calisthenicsHabit, '2026-12-01', fullLogs, [])).toBe(
      'goal_hit'
    );
  });

  it('evaluates each subtask adaptive rule (hits, ease, window) independently', () => {
    const logs: HabitLog[] = [
      { id: '1', habitId: 'fit-1', date: '2026-11-28', value: 10, goalAtTime: 10, createdAt: 1, cycleExerciseId: 'cal-pushups' },
      { id: '2', habitId: 'fit-1', date: '2026-11-29', value: 10, goalAtTime: 10, createdAt: 1, cycleExerciseId: 'cal-pushups' },
      { id: '3', habitId: 'fit-1', date: '2026-11-30', value: 10, goalAtTime: 10, createdAt: 1, cycleExerciseId: 'cal-pushups' },
    ];
    // Pushups hit 3/5 -> ramps up 10 -> 15; Ab Workout missed 7/7 -> ramps down 15 -> 10
    const res = evaluateCycleSubtasksOnRollover(calisthenicsHabit, '2026-11-30', logs);
    expect(res.changes).toEqual([
      {
        exerciseId: 'cal-pushups',
        exerciseName: 'Pushups',
        unitLabel: 'reps',
        oldGoal: 10,
        newGoal: 15,
        reason: 'ramp_up',
      },
      {
        exerciseId: 'cal-abs',
        exerciseName: 'Ab Workout',
        unitLabel: 'reps',
        oldGoal: 15,
        newGoal: 10,
        reason: 'ramp_down',
      },
    ]);
  });
});
