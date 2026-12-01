import { db, DEFAULT_SETTINGS } from './database';
import type {
  AppSettings,
  FreezeUse,
  GoalHistoryEntry,
  Habit,
  HabitLog,
} from '../types/habit';

export interface IStreakBackup {
  version: 1;
  exportedAt: string;
  habits: Habit[];
  logs: HabitLog[];
  goalHistory: GoalHistoryEntry[];
  freezeUses: FreezeUse[];
  settings: AppSettings;
}

export async function exportAllData(): Promise<IStreakBackup> {
  const [habits, logs, goalHistory, freezeUses, settings] = await Promise.all([
    db.habits.toArray(),
    db.logs.toArray(),
    db.goalHistory.toArray(),
    db.freezeUses.toArray(),
    db.settings.get('default'),
  ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    habits,
    logs,
    goalHistory,
    freezeUses,
    settings: settings ?? DEFAULT_SETTINGS,
  };
}

export async function importAllData(rawJson: string): Promise<{
  habitsCount: number;
  logsCount: number;
}> {
  const parsed: unknown = JSON.parse(rawJson);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup file format.');
  }

  const data = parsed as Partial<IStreakBackup>;
  if (
    !Array.isArray(data.habits) ||
    !Array.isArray(data.logs) ||
    !Array.isArray(data.goalHistory) ||
    !Array.isArray(data.freezeUses)
  ) {
    throw new Error('Backup file is missing required iStreak tables.');
  }

  const nextSettings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(data.settings ?? {}),
    id: 'default',
  };

  await db.transaction(
    'rw',
    db.habits,
    db.logs,
    db.goalHistory,
    db.freezeUses,
    db.settings,
    async () => {
      await db.habits.clear();
      await db.logs.clear();
      await db.goalHistory.clear();
      await db.freezeUses.clear();
      await db.settings.clear();

      if (data.habits!.length > 0) await db.habits.bulkAdd(data.habits!);
      if (data.logs!.length > 0) await db.logs.bulkAdd(data.logs!);
      if (data.goalHistory!.length > 0) await db.goalHistory.bulkAdd(data.goalHistory!);
      if (data.freezeUses!.length > 0) await db.freezeUses.bulkAdd(data.freezeUses!);
      await db.settings.put(nextSettings);
    }
  );

  return {
    habitsCount: data.habits.length,
    logsCount: data.logs.length,
  };
}

export async function clearAllData(): Promise<void> {
  await db.transaction(
    'rw',
    db.habits,
    db.logs,
    db.goalHistory,
    db.freezeUses,
    db.settings,
    async () => {
      await db.habits.clear();
      await db.logs.clear();
      await db.goalHistory.clear();
      await db.freezeUses.clear();
      await db.settings.put(DEFAULT_SETTINGS);
    }
  );
}
