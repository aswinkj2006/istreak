import type {
  FreezeUse,
  GoalChangeReason,
  GoalHistoryEntry,
  Habit,
  HabitLog,
} from '../types/habit';
import { daysBetweenLocal, getLastNDays } from './dates';
import { aggregateLogsByDate, dayStatus } from './streaks';

export interface AdaptiveGoalEvaluation {
  shouldChange: boolean;
  newGoal: number;
  reason: Exclude<GoalChangeReason, 'manual'> | null;
}

/**
 * Evaluates whether a habit's goal should ramp up or ramp down on `evaluationDate`.
 *
 * Rules:
 * - Cooldown: after any goal change (ramp_up, ramp_down, or manual), wait at least
 *   `windowDays` before the next automatic change.
 * - Ramp up: if `goal_hit` on >= `hitDaysRequired` of the last `windowDays`,
 *   increase `currentGoal` by `step` (capped at `maxGoal`).
 * - Ramp down: if `missed` or `frozen` (not `goal_hit` and not `minimum_hit`) on
 *   >= `missDaysTrigger` of the last `windowDays`, decrease `currentGoal` by `step`
 *   (floored at `minGoal`).
 */
export function evaluateAdaptiveGoal(
  habit: Habit,
  evaluationDate: string,
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  goalHistory: GoalHistoryEntry[]
): AdaptiveGoalEvaluation {
  const agg = aggregateLogsByDate(logs, habit.id);

  const habitHistory = goalHistory
    .filter((g) => g.habitId === habit.id && g.date <= evaluationDate)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  const lastChangeDate = habitHistory[0]?.date ?? null;

  // Check ramp-up first; if the ramp-up threshold is met, never fall through to ramp-down
  const upWindow = habit.rampUpRule.windowDays;
  const upCooldownOk =
    !lastChangeDate || daysBetweenLocal(lastChangeDate, evaluationDate) >= upWindow;

  if (upCooldownOk && upWindow > 0) {
    const windowDates = getLastNDays(evaluationDate, upWindow);
    let hitCount = 0;
    for (const d of windowDates) {
      if (dayStatus(habit, d, logs, freezeUses, agg) === 'goal_hit') {
        hitCount += 1;
      }
    }
    if (hitCount >= habit.rampUpRule.hitDaysRequired) {
      if (habit.currentGoal < habit.maxGoal) {
        const nextGoal = Math.min(habit.maxGoal, habit.currentGoal + habit.step);
        if (nextGoal !== habit.currentGoal) {
          return { shouldChange: true, newGoal: nextGoal, reason: 'ramp_up' };
        }
      }
      return { shouldChange: false, newGoal: habit.currentGoal, reason: null };
    }
  }

  // Check ramp-down (minimum_hit keeps streak alive and does NOT trigger ramp-down)
  const downWindow = habit.rampDownRule.windowDays;
  const downCooldownOk =
    !lastChangeDate || daysBetweenLocal(lastChangeDate, evaluationDate) >= downWindow;

  if (downCooldownOk && habit.currentGoal > habit.minGoal && downWindow > 0) {
    const windowDates = getLastNDays(evaluationDate, downWindow);
    let missCount = 0;
    for (const d of windowDates) {
      const status = dayStatus(habit, d, logs, freezeUses, agg);
      if (status === 'missed' || status === 'frozen') {
        missCount += 1;
      }
    }
    if (missCount >= habit.rampDownRule.missDaysTrigger) {
      const nextGoal = Math.max(habit.minGoal, habit.currentGoal - habit.step);
      if (nextGoal !== habit.currentGoal) {
        return { shouldChange: true, newGoal: nextGoal, reason: 'ramp_down' };
      }
    }
  }

  return { shouldChange: false, newGoal: habit.currentGoal, reason: null };
}
