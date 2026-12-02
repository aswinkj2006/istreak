export type HabitType = 'count' | 'duration' | 'boolean';

export type HabitIconId =
  | 'code'
  | 'dumbbell'
  | 'clock'
  | 'book'
  | 'flame'
  | 'target'
  | 'brain'
  | 'heart'
  | 'droplet'
  | 'terminal'
  | 'zap'
  | 'compass';

export type DayStatus = 'goal_hit' | 'minimum_hit' | 'frozen' | 'revived' | 'missed';

export type GoalChangeReason = 'ramp_up' | 'ramp_down' | 'manual';

export interface RampUpRule {
  hitDaysRequired: number;
  windowDays: number;
}

export interface RampDownRule {
  missDaysTrigger: number;
  windowDays: number;
}

export interface CycleExercise {
  id: string;
  name: string;
  unitLabel: string;
  currentGoal: number;
  step: number;
  minGoal: number;
  maxGoal: number;
  minimumDayValue: number;
  rampUpRule: RampUpRule;
  rampDownRule: RampDownRule;
  lastGoalChangeDate?: string;
  variants?: string[];
}

export interface Habit {
  id: string;
  name: string;
  icon: HabitIconId;
  color: string; // hex color, e.g. '#6366F1'
  unitLabel: string;
  type: HabitType;
  startGoal: number;
  currentGoal: number;
  step: number;
  minGoal: number;
  maxGoal: number;
  minimumDayValue: number;
  rampUpRule: RampUpRule;
  rampDownRule: RampDownRule;
  freezesAvailable: number;
  createdAt: number;
  archived: boolean;
  cycle?: CycleExercise[];
  cycleIndex?: number;
  cycleCompletions?: number;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD local after applying dayCutoffHour
  value: number;
  goalAtTime: number;
  note?: string;
  effort?: number; // optional 1-5 rating
  createdAt: number;
  cycleExerciseId?: string;
  cycleExerciseName?: string;
}

export type SkipReasonTag = 'exam' | 'travel' | 'sick' | 'busy' | 'tired';

export interface SkipNote {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  reason: SkipReasonTag;
}

export interface GoalHistoryEntry {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  oldGoal: number;
  newGoal: number;
  reason: GoalChangeReason;
}

export interface FreezeUse {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
}

export interface ReviveUse {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD bridged by revival
}

export interface ActiveRevival {
  habitId: string;
  targetDate: string; // YYYY-MM-DD (today)
  missedDates: string[];
  cappedDays: number;
  previousStreak: number;
}

export interface InsightsResponse {
  wentWell: string[];
  slipped: string[];
  patterns: string[];
  suggestion: string;
}

export interface CachedInsights {
  generatedAt: string; // ISO timestamp
  data: InsightsResponse;
}

export interface AppSettings {
  id: string; // 'default'
  dayCutoffHour: number; // default 4
  theme: 'obsidian-indigo';
  aiEnabled: boolean;
  weekStartsOn: 0 | 1;
  lastRolloverDate?: string; // YYYY-MM-DD
  cachedInsights?: CachedInsights;
  activeRevivals?: Record<string, ActiveRevival>;
  backupBannerDismissed?: boolean;
}

export type LevelTierId =
  | 'spark'
  | 'ember'
  | 'surge'
  | 'vanguard'
  | 'zenith'
  | 'apex';

export interface LevelInfo {
  level: number;
  tierId: LevelTierId;
  title: string;
  xp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progress: number; // 0..1
}

export type AchievementId =
  | 'first_log'
  | 'streak_7'
  | 'streak_30'
  | 'streak_60'
  | 'streak_100'
  | 'goal_crusher'
  | 'freeze_keeper'
  | 'volume_100';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  unlocked: boolean;
}
