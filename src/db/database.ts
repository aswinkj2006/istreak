import Dexie, { type EntityTable } from 'dexie';
import type {
  AppSettings,
  FreezeUse,
  GoalHistoryEntry,
  Habit,
  HabitLog,
} from '../types/habit';

export class IStreakDB extends Dexie {
  habits!: EntityTable<Habit, 'id'>;
  logs!: EntityTable<HabitLog, 'id'>;
  goalHistory!: EntityTable<GoalHistoryEntry, 'id'>;
  freezeUses!: EntityTable<FreezeUse, 'id'>;
  settings!: EntityTable<AppSettings, 'id'>;

  constructor() {
    super('istreak_db');

    this.version(1).stores({
      habits: 'id, archived, createdAt',
      logs: 'id, habitId, date, [habitId+date], createdAt',
      goalHistory: 'id, habitId, date',
      freezeUses: 'id, habitId, date, [habitId+date]',
      settings: 'id',
    });
  }
}

export const db = new IStreakDB();

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'default',
  dayCutoffHour: 4,
  theme: 'obsidian-indigo',
  aiEnabled: true,
  weekStartsOn: 1,
  lastRolloverDate: undefined,
};

let storageInitPromise: Promise<void> | null = null;

export async function initializeDatabase(): Promise<void> {
  if (storageInitPromise) return storageInitPromise;

  storageInitPromise = (async () => {
    const existing = await db.settings.get('default');
    if (!existing) {
      await db.settings.put(DEFAULT_SETTINGS);
    }

    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      try {
        await navigator.storage.persist();
      } catch {
        // Ignore if browser denies or throws in private mode
      }
    }
  })();

  return storageInitPromise;
}
