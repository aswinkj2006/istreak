import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BarChart3, CheckCircle2, Settings, Sparkles } from 'lucide-react';
import { HabitEditorSheet } from './components/HabitEditorSheet';
import { db, DEFAULT_SETTINGS, initializeDatabase } from './db/database';
import { effectiveDate } from './logic/dates';
import { generateId } from './logic/ids';
import {
  processRollover,
  type GoalAdjustmentNotification,
} from './logic/rollover';
import { currentStreak } from './logic/streaks';
import { HabitDetailScreen } from './screens/HabitDetailScreen';
import { InsightsScreen } from './screens/InsightsScreen';
import { OverviewScreen } from './screens/OverviewScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TodayScreen } from './screens/TodayScreen';
import type { CycleExercise, Habit } from './types/habit';

type TabId = 'today' | 'overview' | 'insights' | 'settings';
const MILESTONE_DAYS = new Set([7, 30, 60, 100]);

export function App() {
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [selectedHabitId, setSelectedHabitId] = useState<string | null>(null);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [goalNotifications, setGoalNotifications] = useState<
    GoalAdjustmentNotification[]
  >([]);
  const [milestoneBanner, setMilestoneBanner] = useState<{
    habitName: string;
    streak: number;
  } | null>(null);
  const lastRolloverCheckRef = useRef<string | null>(null);

  useEffect(() => {
    void initializeDatabase();
  }, []);

  const habits = useLiveQuery(() => db.habits.orderBy('createdAt').toArray(), []) ?? [];
  const logs = useLiveQuery(() => db.logs.toArray(), []) ?? [];
  const freezeUses = useLiveQuery(() => db.freezeUses.toArray(), []) ?? [];
  const goalHistory = useLiveQuery(() => db.goalHistory.toArray(), []) ?? [];
  const settings =
    useLiveQuery(() => db.settings.get('default'), []) ?? DEFAULT_SETTINGS;

  const todayStr = effectiveDate(new Date(), settings.dayCutoffHour);

  // Run day-rollover freeze & adaptive goal engine once per effective day
  useEffect(() => {
    if (habits.length === 0) return;
    if (lastRolloverCheckRef.current === todayStr) return;
    lastRolloverCheckRef.current = todayStr;

    const result = processRollover(
      habits,
      logs,
      freezeUses,
      goalHistory,
      settings.lastRolloverDate,
      todayStr,
      settings.dayCutoffHour
    );

    if (
      result.updatedHabits.length === 0 &&
      result.newFreezeUses.length === 0 &&
      result.newGoalHistory.length === 0 &&
      settings.lastRolloverDate === result.nextLastRolloverDate
    ) {
      return;
    }

    void db
      .transaction(
        'rw',
        db.habits,
        db.freezeUses,
        db.goalHistory,
        db.settings,
        async () => {
          for (const h of result.updatedHabits) {
            await db.habits.put(h);
          }
          if (result.newFreezeUses.length > 0) {
            await db.freezeUses.bulkAdd(result.newFreezeUses);
          }
          if (result.newGoalHistory.length > 0) {
            await db.goalHistory.bulkAdd(result.newGoalHistory);
          }
          await db.settings.update('default', {
            lastRolloverDate: result.nextLastRolloverDate,
          });
        }
      )
      .then(() => {
        if (result.notifications.length > 0) {
          setGoalNotifications((prev) => [...prev, ...result.notifications]);
        }
      });
  }, [habits, logs, freezeUses, goalHistory, settings, todayStr]);

  const checkMilestoneAfterLog = async (habit: Habit, date: string) => {
    const updatedLogs = await db.logs.toArray();
    const { streak } = currentStreak(habit, date, updatedLogs, freezeUses);
    if (MILESTONE_DAYS.has(streak)) {
      setMilestoneBanner({ habitName: habit.name, streak });
    }
  };

  const handleLogValue = async (
    habit: Habit,
    date: string,
    value: number,
    note?: string,
    subtask?: CycleExercise
  ) => {
    await db.logs.add({
      id: generateId(),
      habitId: habit.id,
      date,
      value,
      goalAtTime: subtask ? subtask.currentGoal : habit.currentGoal,
      note,
      createdAt: Date.now(),
      cycleExerciseId: subtask?.id,
      cycleExerciseName: subtask?.name,
    });
    await checkMilestoneAfterLog(habit, date);
  };

  const handleUndoLastLog = async (
    habitId: string,
    date: string,
    subtaskId?: string
  ) => {
    const todaysLogs = await db.logs
      .where('[habitId+date]')
      .equals([habitId, date])
      .sortBy('createdAt');
    const filtered = subtaskId
      ? todaysLogs.filter((l) => l.cycleExerciseId === subtaskId)
      : todaysLogs;
    const latest = filtered[filtered.length - 1];
    if (latest) {
      await db.logs.delete(latest.id);
    }
  };

  const handleToggleBoolean = async (
    habit: Habit,
    date: string,
    isDone: boolean
  ) => {
    if (isDone) {
      const todaysLogs = await db.logs
        .where('[habitId+date]')
        .equals([habit.id, date])
        .toArray();
      await db.logs.bulkDelete(todaysLogs.map((l) => l.id));
    } else {
      await handleLogValue(habit, date, 1);
    }
  };

  const handleSaveHabit = async (
    data: Omit<Habit, 'id' | 'createdAt' | 'freezesAvailable' | 'archived'>,
    existingId?: string
  ) => {
    if (existingId) {
      const prev = await db.habits.get(existingId);
      await db.habits.update(existingId, data);
      if (prev && prev.currentGoal !== data.currentGoal) {
        await db.goalHistory.add({
          id: generateId(),
          habitId: existingId,
          date: todayStr,
          oldGoal: prev.currentGoal,
          newGoal: data.currentGoal,
          reason: 'manual',
        });
      }
    } else {
      await db.habits.add({
        ...data,
        id: generateId(),
        freezesAvailable: 0,
        createdAt: Date.now(),
        archived: false,
      });
    }
  };

  const handleDeleteHabit = async (id: string) => {
    await db.transaction(
      'rw',
      db.habits,
      db.logs,
      db.goalHistory,
      db.freezeUses,
      async () => {
        await db.habits.delete(id);
        await db.logs.where('habitId').equals(id).delete();
        await db.goalHistory.where('habitId').equals(id).delete();
        await db.freezeUses.where('habitId').equals(id).delete();
      }
    );
    if (selectedHabitId === id) {
      setSelectedHabitId(null);
    }
  };

  const handleUndoGoalChange = async (notif: GoalAdjustmentNotification) => {
    const { historyEntry } = notif;
    await db.transaction('rw', db.habits, db.goalHistory, async () => {
      await db.habits.update(historyEntry.habitId, {
        currentGoal: historyEntry.oldGoal,
      });
      await db.goalHistory.delete(historyEntry.id);
    });
    setGoalNotifications((prev) =>
      prev.filter((n) => n.historyEntry.id !== historyEntry.id)
    );
  };

  const selectedHabit = selectedHabitId
    ? habits.find((h) => h.id === selectedHabitId) ?? null
    : null;

  const tabs: { id: TabId; label: string; Icon: typeof CheckCircle2 }[] = [
    { id: 'today', label: 'Today', Icon: CheckCircle2 },
    { id: 'overview', label: 'Overview', Icon: BarChart3 },
    { id: 'insights', label: 'Insights', Icon: Sparkles },
    { id: 'settings', label: 'Settings', Icon: Settings },
  ];

  return (
    <div className="min-h-dvh bg-black text-white">
      <main>
        {activeTab === 'today' && selectedHabit ? (
          <HabitDetailScreen
            habit={selectedHabit}
            logs={logs}
            freezeUses={freezeUses}
            goalHistory={goalHistory}
            todayStr={todayStr}
            weekStartsOn={settings.weekStartsOn}
            onBack={() => setSelectedHabitId(null)}
            onEdit={() => setEditingHabit(selectedHabit)}
          />
        ) : activeTab === 'today' ? (
          <TodayScreen
            habits={habits}
            logs={logs}
            freezeUses={freezeUses}
            goalHistory={goalHistory}
            cutoffHour={settings.dayCutoffHour}
            goalNotifications={goalNotifications}
            milestoneBanner={milestoneBanner}
            onSelectHabit={(id) => setSelectedHabitId(id)}
            onUndoGoalChange={handleUndoGoalChange}
            onDismissGoalNotification={(id) =>
              setGoalNotifications((prev) =>
                prev.filter((n) => n.historyEntry.id !== id)
              )
            }
            onDismissMilestone={() => setMilestoneBanner(null)}
            onLogValue={handleLogValue}
            onUndoLastLog={handleUndoLastLog}
            onToggleBoolean={handleToggleBoolean}
            onSaveHabit={handleSaveHabit}
            onDeleteHabit={handleDeleteHabit}
          />
        ) : activeTab === 'overview' ? (
          <OverviewScreen
            habits={habits}
            logs={logs}
            freezeUses={freezeUses}
            todayStr={todayStr}
            weekStartsOn={settings.weekStartsOn}
            cutoffHour={settings.dayCutoffHour}
          />
        ) : activeTab === 'settings' ? (
          <SettingsScreen settings={settings} />
        ) : (
          <InsightsScreen
            habits={habits}
            logs={logs}
            freezeUses={freezeUses}
            goalHistory={goalHistory}
            settings={settings}
            todayStr={todayStr}
          />
        )}
      </main>

      {editingHabit && (
        <HabitEditorSheet
          existing={editingHabit}
          onClose={() => setEditingHabit(null)}
          onSave={handleSaveHabit}
          onDelete={handleDeleteHabit}
        />
      )}

      {/* iOS Translucent Bottom Tab Bar */}
      <nav
        aria-label="Primary"
        className="fixed bottom-0 inset-x-0 z-40 tab-bar-blur border-t border-white/10 safe-bottom"
      >
        <div className="max-w-md mx-auto grid grid-cols-4 px-2 pt-1.5">
          {tabs.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  if (id !== 'today') setSelectedHabitId(null);
                }}
                className={`min-h-12 flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                  active ? 'text-indigo-400' : 'text-[#8E8E93]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.8} />
                <span className="text-[11px] font-medium">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default App;
