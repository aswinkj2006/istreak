import type {
  AchievementDef,
  FreezeUse,
  GoalHistoryEntry,
  Habit,
  HabitLog,
  LevelInfo,
  LevelTierId,
} from '../types/habit';
import { aggregateLogsByDate, currentStreak, dayStatus, longestStreak } from './streaks';

const LEVEL_TIERS: { minLevel: number; tierId: LevelTierId; title: string }[] = [
  { minLevel: 1, tierId: 'spark', title: 'Spark' },
  { minLevel: 3, tierId: 'ember', title: 'Ember' },
  { minLevel: 6, tierId: 'surge', title: 'Surge' },
  { minLevel: 10, tierId: 'vanguard', title: 'Vanguard' },
  { minLevel: 15, tierId: 'zenith', title: 'Zenith' },
  { minLevel: 22, tierId: 'apex', title: 'Apex' },
];

export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  // Quadratic curve: L2=100, L3=250, L4=450, L5=700 ...
  return Math.floor(25 * (level - 1) * (level + 2));
}

export function computeLevelInfo(xp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  let level = 1;
  while (xpForLevel(level + 1) <= safeXp) {
    level += 1;
  }

  const currentLevelXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  const span = Math.max(1, nextLevelXp - currentLevelXp);
  const progress = Math.min(1, Math.max(0, (safeXp - currentLevelXp) / span));

  let tier = LEVEL_TIERS[0];
  for (const candidate of LEVEL_TIERS) {
    if (level >= candidate.minLevel) {
      tier = candidate;
    }
  }

  return {
    level,
    tierId: tier.tierId,
    title: tier.title,
    xp: safeXp,
    currentLevelXp,
    nextLevelXp,
    progress,
  };
}

export function computeAchievements(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  goalHistory: GoalHistoryEntry[],
  todayStr: string
): AchievementDef[] {
  const activeHabits = habits.filter((h) => !h.archived);
  let maxStreak = 0;
  let totalGoalHits = 0;

  for (const habit of activeHabits) {
    const cur = currentStreak(habit, todayStr, logs, freezeUses).streak;
    const best = longestStreak(habit, todayStr, logs, freezeUses);
    maxStreak = Math.max(maxStreak, cur, best);

    const agg = aggregateLogsByDate(logs, habit.id);
    for (const date of agg.keys()) {
      if (dayStatus(habit, date, logs, freezeUses, agg) === 'goal_hit') {
        totalGoalHits += 1;
      }
    }
  }

  const hasRampUp = goalHistory.some((g) => g.reason === 'ramp_up');
  const hasFreeze = activeHabits.some((h) => h.freezesAvailable > 0) || freezeUses.length > 0;

  return [
    {
      id: 'first_log',
      title: 'First Signal',
      description: 'Log your very first habit entry',
      unlocked: logs.length > 0,
    },
    {
      id: 'streak_7',
      title: '7-Day Circuit',
      description: 'Reach a 7-day streak on any habit',
      unlocked: maxStreak >= 7,
    },
    {
      id: 'streak_30',
      title: '30-Day Iron',
      description: 'Maintain a 30-day streak on any habit',
      unlocked: maxStreak >= 30,
    },
    {
      id: 'streak_60',
      title: '60-Day Momentum',
      description: 'Maintain a 60-day streak on any habit',
      unlocked: maxStreak >= 60,
    },
    {
      id: 'streak_100',
      title: 'Centurion',
      description: 'Reach a 100-day streak on any habit',
      unlocked: maxStreak >= 100,
    },
    {
      id: 'goal_crusher',
      title: 'Levelled Up',
      description: 'Earn an adaptive goal ramp-up',
      unlocked: hasRampUp,
    },
    {
      id: 'freeze_keeper',
      title: 'Cryo Shield',
      description: 'Earn or use a streak freeze',
      unlocked: hasFreeze,
    },
    {
      id: 'volume_100',
      title: 'Century Club',
      description: 'Hit your daily goal 100 total times',
      unlocked: totalGoalHits >= 100,
    },
  ];
}

export function computeTotalXp(
  habits: Habit[],
  logs: HabitLog[],
  freezeUses: FreezeUse[],
  goalHistory: GoalHistoryEntry[],
  todayStr: string
): number {
  let xp = 0;

  for (const habit of habits) {
    const agg = aggregateLogsByDate(logs, habit.id);
    for (const date of agg.keys()) {
      const status = dayStatus(habit, date, logs, freezeUses, agg);
      if (status === 'goal_hit') xp += 25;
      else if (status === 'minimum_hit') xp += 10;
    }
    const { streak } = currentStreak(habit, todayStr, logs, freezeUses);
    xp += streak * 2;
  }

  const achievements = computeAchievements(
    habits,
    logs,
    freezeUses,
    goalHistory,
    todayStr
  );
  xp += achievements.filter((a) => a.unlocked).length * 50;

  return xp;
}
