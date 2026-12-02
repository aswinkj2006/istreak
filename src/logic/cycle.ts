import type {
  CycleExercise,
  DayStatus,
  FreezeUse,
  Habit,
  HabitLog,
  ReviveUse,
} from '../types/habit';
import { daysBetweenLocal, getLastNDays } from './dates';

/**
 * Returns the daily rotating variant name for a subtask (e.g. Ab Workout)
 * based on the local calendar date.
 */
export function getSubtaskVariantName(
  exercise: CycleExercise,
  dateStr: string
): string | null {
  if (!exercise.variants || exercise.variants.length === 0) return null;
  const dayIndex = Math.abs(daysBetweenLocal('2026-01-01', dateStr));
  return exercise.variants[dayIndex % exercise.variants.length];
}

export function getSubtaskValueForDate(
  logs: HabitLog[],
  habitId: string,
  subtaskId: string,
  dateStr: string
): number {
  let sum = 0;
  for (const log of logs) {
    if (
      log.habitId === habitId &&
      log.cycleExerciseId === subtaskId &&
      log.date === dateStr
    ) {
      sum += log.value;
    }
  }
  return sum;
}

export function getSubtaskDayStatus(
  subtask: CycleExercise,
  value: number,
  goalOverride?: number
): 'goal_hit' | 'minimum_hit' | 'missed' {
  const target = goalOverride && goalOverride > 0 ? goalOverride : subtask.currentGoal;
  if (value >= target) return 'goal_hit';
  if (subtask.minimumDayValue > 0 && value >= subtask.minimumDayValue) {
    return 'minimum_hit';
  }
  return 'missed';
}

/**
 * Computes the overall DayStatus for a habit with daily subtasks:
 * - `goal_hit` if ALL subtasks hit their goal
 * - `minimum_hit` if at least 1 subtask hit goal or minimumDayValue
 * - `frozen` if a freeze was used
 * - `missed` otherwise
 */
export function getParentCycleDayStatus(
  habit: Habit,
  dateStr: string,
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  reviveUses: ReviveUse[] = []
): DayStatus {
  if (!habit.cycle || habit.cycle.length === 0) return 'missed';

  let allGoalHit = true;
  let anyAlive = false;

  for (const sub of habit.cycle) {
    const val = getSubtaskValueForDate(logs, habit.id, sub.id, dateStr);
    const subStatus = getSubtaskDayStatus(sub, val);
    if (subStatus !== 'goal_hit') allGoalHit = false;
    if (subStatus === 'goal_hit' || subStatus === 'minimum_hit') anyAlive = true;
  }

  if (allGoalHit) return 'goal_hit';
  if (anyAlive) return 'minimum_hit';

  const isFrozen = freezeUses.some(
    (f) => f.habitId === habit.id && f.date === dateStr
  );
  if (isFrozen) return 'frozen';

  const isRevived = reviveUses.some(
    (r) => r.habitId === habit.id && r.date === dateStr
  );
  return isRevived ? 'revived' : 'missed';
}

export interface SubtaskGoalChange {
  exerciseId: string;
  exerciseName: string;
  unitLabel: string;
  oldGoal: number;
  newGoal: number;
  reason: 'ramp_up' | 'ramp_down';
}

/**
 * Evaluates each subtask's own adaptive goal rules (hits, ease, window)
 * on day rollover.
 */
export function evaluateCycleSubtasksOnRollover(
  habit: Habit,
  evaluationDate: string,
  logs: HabitLog[]
): { updatedHabit: Habit; changes: SubtaskGoalChange[] } {
  if (!habit.cycle || habit.cycle.length === 0) {
    return { updatedHabit: habit, changes: [] };
  }

  const changes: SubtaskGoalChange[] = [];
  const nextCycle = habit.cycle.map((sub) => {
    const upWindow = sub.rampUpRule.windowDays;
    const downWindow = sub.rampDownRule.windowDays;

    const upCooldownOk =
      !sub.lastGoalChangeDate ||
      daysBetweenLocal(sub.lastGoalChangeDate, evaluationDate) >= upWindow;

    if (upCooldownOk && upWindow > 0) {
      const dates = getLastNDays(evaluationDate, upWindow);
      let hitCount = 0;
      for (const d of dates) {
        const val = getSubtaskValueForDate(logs, habit.id, sub.id, d);
        if (getSubtaskDayStatus(sub, val) === 'goal_hit') {
          hitCount += 1;
        }
      }
      if (hitCount >= sub.rampUpRule.hitDaysRequired) {
        if (sub.currentGoal < sub.maxGoal) {
          const nextGoal = Math.min(sub.maxGoal, sub.currentGoal + sub.step);
          if (nextGoal !== sub.currentGoal) {
            changes.push({
              exerciseId: sub.id,
              exerciseName: sub.name,
              unitLabel: sub.unitLabel,
              oldGoal: sub.currentGoal,
              newGoal: nextGoal,
              reason: 'ramp_up',
            });
            return {
              ...sub,
              currentGoal: nextGoal,
              lastGoalChangeDate: evaluationDate,
            };
          }
        }
        return sub;
      }
    }

    const downCooldownOk =
      !sub.lastGoalChangeDate ||
      daysBetweenLocal(sub.lastGoalChangeDate, evaluationDate) >= downWindow;

    if (downCooldownOk && sub.currentGoal > sub.minGoal && downWindow > 0) {
      const dates = getLastNDays(evaluationDate, downWindow);
      let missCount = 0;
      for (const d of dates) {
        const val = getSubtaskValueForDate(logs, habit.id, sub.id, d);
        if (getSubtaskDayStatus(sub, val) === 'missed') {
          missCount += 1;
        }
      }
      if (missCount >= sub.rampDownRule.missDaysTrigger) {
        const nextGoal = Math.max(sub.minGoal, sub.currentGoal - sub.step);
        if (nextGoal !== sub.currentGoal) {
          changes.push({
            exerciseId: sub.id,
            exerciseName: sub.name,
            unitLabel: sub.unitLabel,
            oldGoal: sub.currentGoal,
            newGoal: nextGoal,
            reason: 'ramp_down',
          });
          return {
            ...sub,
            currentGoal: nextGoal,
            lastGoalChangeDate: evaluationDate,
          };
        }
      }
    }

    return sub;
  });

  if (changes.length === 0) {
    return { updatedHabit: habit, changes: [] };
  }

  return {
    updatedHabit: {
      ...habit,
      cycle: nextCycle,
    },
    changes,
  };
}
