import type {
  FreezeUse,
  GoalHistoryEntry,
  Habit,
  HabitLog,
} from '../types/habit';
import { evaluateAdaptiveGoal } from './adaptiveGoals';
import { evaluateCycleSubtasksOnRollover } from './cycle';
import { addDaysLocal, daysBetweenLocal, effectiveDate } from './dates';
import { generateId } from './ids';
import { currentStreak, tryConsumeFreeze } from './streaks';

export interface GoalAdjustmentNotification {
  historyEntry: GoalHistoryEntry;
  habitName: string;
  unitLabel: string;
}

export interface RolloverResult {
  updatedHabits: Habit[];
  newFreezeUses: FreezeUse[];
  newGoalHistory: GoalHistoryEntry[];
  notifications: GoalAdjustmentNotification[];
  nextLastRolloverDate: string;
}

/**
 * Processes all completed days between `lastRolloverDate` (exclusive) and
 * `yesterday` (inclusive) for freeze consumption, freeze earning, and adaptive
 * goal evaluation. Pure and deterministic when `idFactory` is provided.
 */
export function processRollover(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  goalHistory: GoalHistoryEntry[],
  lastRolloverDate: string | undefined,
  todayStr: string,
  cutoffHour: number,
  idFactory: () => string = generateId
): RolloverResult {
  const yesterday = addDaysLocal(todayStr, -1);

  if (lastRolloverDate && lastRolloverDate >= yesterday) {
    return {
      updatedHabits: [],
      newFreezeUses: [],
      newGoalHistory: [],
      notifications: [],
      nextLastRolloverDate: lastRolloverDate,
    };
  }

  const startDay = lastRolloverDate
    ? addDaysLocal(lastRolloverDate, 1)
    : yesterday;
  const totalDays = Math.min(60, Math.max(0, daysBetweenLocal(startDay, yesterday) + 1));

  const workingHabits = habits.map((h) => ({ ...h }));
  const dirtyHabitIds = new Set<string>();
  const allFreezes = [...freezeUses];
  const allGoalHistory = [...goalHistory];
  const newFreezeUses: FreezeUse[] = [];
  const newGoalHistory: GoalHistoryEntry[] = [];
  const notifications: GoalAdjustmentNotification[] = [];

  for (let i = 0; i < totalDays; i++) {
    const dayStr = addDaysLocal(startDay, i);

    for (const habit of workingHabits) {
      if (habit.archived) continue;

      const createdDate = effectiveDate(new Date(habit.createdAt), cutoffHour);
      if (dayStr < createdDate) continue;

      // 1. Auto-consume freeze if missed
      const consumeResult = tryConsumeFreeze(habit, dayStr, logs, allFreezes);
      if (consumeResult.consumed) {
        const freezeUse: FreezeUse = {
          id: idFactory(),
          habitId: habit.id,
          date: dayStr,
        };
        allFreezes.push(freezeUse);
        newFreezeUses.push(freezeUse);
        habit.freezesAvailable = consumeResult.nextFreezesAvailable;
        dirtyHabitIds.add(habit.id);
      }

      // 2. Earn 1 freeze every 7 consecutive streak days (max 2 stored)
      const { streak } = currentStreak(habit, dayStr, logs, allFreezes);
      if (streak > 0 && streak % 7 === 0 && habit.freezesAvailable < 2) {
        habit.freezesAvailable = Math.min(2, habit.freezesAvailable + 1);
        dirtyHabitIds.add(habit.id);
      }

      // 3. Adaptive goal evaluation (per-subtask for cycle habits, or habit-level)
      if (habit.cycle && habit.cycle.length > 0) {
        const cycleRes = evaluateCycleSubtasksOnRollover(habit, dayStr, logs);
        if (cycleRes.changes.length > 0) {
          Object.assign(habit, cycleRes.updatedHabit);
          dirtyHabitIds.add(habit.id);
          for (const change of cycleRes.changes) {
            const entry: GoalHistoryEntry = {
              id: idFactory(),
              habitId: habit.id,
              date: dayStr,
              oldGoal: change.oldGoal,
              newGoal: change.newGoal,
              reason: change.reason,
            };
            allGoalHistory.push(entry);
            newGoalHistory.push(entry);
            notifications.push({
              historyEntry: entry,
              habitName: `${habit.name} · ${change.exerciseName}`,
              unitLabel: change.unitLabel,
            });
          }
        }
      } else if (habit.type !== 'boolean') {
        const evalResult = evaluateAdaptiveGoal(
          habit,
          dayStr,
          logs,
          allFreezes,
          allGoalHistory
        );
        if (evalResult.shouldChange && evalResult.reason) {
          const entry: GoalHistoryEntry = {
            id: idFactory(),
            habitId: habit.id,
            date: dayStr,
            oldGoal: habit.currentGoal,
            newGoal: evalResult.newGoal,
            reason: evalResult.reason,
          };
          habit.currentGoal = evalResult.newGoal;
          allGoalHistory.push(entry);
          newGoalHistory.push(entry);
          notifications.push({
            historyEntry: entry,
            habitName: habit.name,
            unitLabel: habit.unitLabel,
          });
          dirtyHabitIds.add(habit.id);
        }
      }
    }
  }

  return {
    updatedHabits: workingHabits.filter((h) => dirtyHabitIds.has(h.id)),
    newFreezeUses,
    newGoalHistory,
    notifications,
    nextLastRolloverDate: yesterday,
  };
}
