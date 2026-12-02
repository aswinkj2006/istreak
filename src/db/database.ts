import Dexie, { type EntityTable } from 'dexie';
import type {
  AppSettings,
  FreezeUse,
  GoalHistoryEntry,
  Habit,
  HabitLog,
  ReviveUse,
  SkipNote,
} from '../types/habit';

export class IStreakDB extends Dexie {
  habits!: EntityTable<Habit, 'id'>;
  logs!: EntityTable<HabitLog, 'id'>;
  goalHistory!: EntityTable<GoalHistoryEntry, 'id'>;
  freezeUses!: EntityTable<FreezeUse, 'id'>;
  reviveUses!: EntityTable<ReviveUse, 'id'>;
  skipNotes!: EntityTable<SkipNote, 'id'>;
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

    // Strictly additive v2: preserves all existing v1 data intact
    this.version(2).stores({
      habits: 'id, archived, createdAt',
      logs: 'id, habitId, date, [habitId+date], createdAt',
      goalHistory: 'id, habitId, date',
      freezeUses: 'id, habitId, date, [habitId+date]',
      reviveUses: 'id, habitId, date, [habitId+date]',
      settings: 'id',
    });

    // Strictly additive v3: adds skipNotes without touching existing stores
    this.version(3).stores({
      habits: 'id, archived, createdAt',
      logs: 'id, habitId, date, [habitId+date], createdAt',
      goalHistory: 'id, habitId, date',
      freezeUses: 'id, habitId, date, [habitId+date]',
      reviveUses: 'id, habitId, date, [habitId+date]',
      skipNotes: 'id, habitId, date, [habitId+date]',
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
