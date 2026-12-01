import type { CSSProperties } from 'react';
import {
  BookOpen,
  Brain,
  Code2,
  Compass,
  Clock,
  Droplets,
  Dumbbell,
  Flame,
  HeartPulse,
  Target,
  Terminal,
  Zap,
  Award,
  Shield,
  Sparkles,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type { AchievementId, HabitIconId, LevelTierId } from '../types/habit';

export const HABIT_ICON_IDS: HabitIconId[] = [
  'code',
  'dumbbell',
  'clock',
  'book',
  'flame',
  'target',
  'brain',
  'heart',
  'droplet',
  'terminal',
  'zap',
  'compass',
];

export function HabitVectorIcon({
  icon,
  className = 'w-5 h-5',
  style,
}: {
  icon: HabitIconId;
  className?: string;
  style?: CSSProperties;
}) {
  switch (icon) {
    case 'code':
      return <Code2 className={className} style={style} strokeWidth={2} />;
    case 'dumbbell':
      return <Dumbbell className={className} style={style} strokeWidth={2} />;
    case 'clock':
      return <Clock className={className} style={style} strokeWidth={2} />;
    case 'book':
      return <BookOpen className={className} style={style} strokeWidth={2} />;
    case 'flame':
      return <Flame className={className} style={style} strokeWidth={2} />;
    case 'target':
      return <Target className={className} style={style} strokeWidth={2} />;
    case 'brain':
      return <Brain className={className} style={style} strokeWidth={2} />;
    case 'heart':
      return <HeartPulse className={className} style={style} strokeWidth={2} />;
    case 'droplet':
      return <Droplets className={className} style={style} strokeWidth={2} />;
    case 'terminal':
      return <Terminal className={className} style={style} strokeWidth={2} />;
    case 'zap':
      return <Zap className={className} style={style} strokeWidth={2} />;
    case 'compass':
      return <Compass className={className} style={style} strokeWidth={2} />;
  }
}

export function IStreakMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="imark-ring" x1="10" y1="10" x2="54" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.3" />
        </linearGradient>
        <linearGradient id="imark-bolt" x1="20" y1="12" x2="44" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A5B4FC" />
          <stop offset="55%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
      </defs>
      <circle
        cx="32"
        cy="32"
        r="24"
        stroke="url(#imark-ring)"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="120 32"
        transform="rotate(-55 32 32)"
      />
      <path d="M35 14L21 34H31L28 50L44 29H33L35 14Z" fill="url(#imark-bolt)" />
    </svg>
  );
}

const TIER_COLORS: Record<LevelTierId, { primary: string; secondary: string }> = {
  spark: { primary: '#818CF8', secondary: '#4F46E5' },
  ember: { primary: '#38BDF8', secondary: '#0284C7' },
  surge: { primary: '#10B981', secondary: '#059669' },
  vanguard: { primary: '#A78BFA', secondary: '#7C3AED' },
  zenith: { primary: '#F59E0B', secondary: '#D97706' },
  apex: { primary: '#F43F5E', secondary: '#E11D48' },
};

export function LevelBadgeVector({
  tierId,
  className = 'w-7 h-7',
}: {
  tierId: LevelTierId;
  className?: string;
}) {
  const { primary, secondary } = TIER_COLORS[tierId];
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <polygon
        points="20,3 35,11.5 35,28.5 20,37 5,28.5 5,11.5"
        fill={secondary}
        fillOpacity="0.22"
        stroke={primary}
        strokeWidth="2"
      />
      <polygon
        points="20,9 29,14.5 29,25.5 20,31 11,25.5 11,14.5"
        fill={primary}
        fillOpacity="0.28"
      />
      <path
        d="M21.5 12L15 21.5H20L18.5 28L25 18.5H20L21.5 12Z"
        fill={primary}
      />
    </svg>
  );
}

export function AchievementVector({
  id,
  unlocked,
  className = 'w-6 h-6',
}: {
  id: AchievementId;
  unlocked: boolean;
  className?: string;
}) {
  const colorClass = unlocked ? 'text-indigo-400' : 'text-zinc-600';
  switch (id) {
    case 'first_log':
      return <Sparkles className={`${className} ${colorClass}`} strokeWidth={1.9} />;
    case 'streak_7':
      return <Zap className={`${className} ${colorClass}`} strokeWidth={1.9} />;
    case 'streak_30':
      return <Flame className={`${className} ${colorClass}`} strokeWidth={1.9} />;
    case 'streak_60':
      return <Award className={`${className} ${colorClass}`} strokeWidth={1.9} />;
    case 'streak_100':
      return <Trophy className={`${className} ${colorClass}`} strokeWidth={1.9} />;
    case 'goal_crusher':
      return <TrendingUp className={`${className} ${colorClass}`} strokeWidth={1.9} />;
    case 'freeze_keeper':
      return <Shield className={`${className} ${colorClass}`} strokeWidth={1.9} />;
    case 'volume_100':
      return <Target className={`${className} ${colorClass}`} strokeWidth={1.9} />;
  }
}
