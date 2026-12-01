import { describe, expect, it } from 'vitest';
import type { Habit, HabitLog } from '../../types/habit';
import {
  computeAchievements,
  computeLevelInfo,
  computeTotalXp,
  xpForLevel,
} from '../gamification';

const habit: Habit = {
  id: 'h1',
  name: 'DSA',
  icon: 'code',
  color: '#6366F1',
  unitLabel: 'problems',
  type: 'count',
  startGoal: 1,
  currentGoal: 1,
  step: 1,
  minGoal: 1,
  maxGoal: 3,
  minimumDayValue: 1,
  rampUpRule: { hitDaysRequired: 5, windowDays: 7 },
  rampDownRule: { missDaysTrigger: 2, windowDays: 7 },
  freezesAvailable: 0,
  createdAt: 1000,
  archived: false,
};

describe('gamification logic', () => {
  it('computes levels and tier progression monotonically', () => {
    expect(xpForLevel(1)).toBe(0);
    const l1 = computeLevelInfo(0);
    expect(l1.level).toBe(1);
    expect(l1.tierId).toBe('spark');

    const l3 = computeLevelInfo(xpForLevel(3));
    expect(l3.level).toBe(3);
    expect(l3.tierId).toBe('ember');
    expect(l3.progress).toBe(0);
  });

  it('unlocks achievements and computes total XP', () => {
    const logs: HabitLog[] = Array.from({ length: 7 }, (_, i) => ({
      id: `l-${i}`,
      habitId: 'h1',
      date: `2026-11-${25 + i <= 30 ? 25 + i : '12-0' + (i - 5)}`.replace('11-12-', '12-'),
      value: 1,
      goalAtTime: 1,
      createdAt: 1000 + i,
    }));
    // Fix dates cleanly:
    const cleanDates = [
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
    ];
    logs.forEach((l, idx) => {
      l.date = cleanDates[idx];
    });

    const achievements = computeAchievements([habit], logs, [], [], '2026-12-01');
    const firstLog = achievements.find((a) => a.id === 'first_log');
    const streak7 = achievements.find((a) => a.id === 'streak_7');
    const streak30 = achievements.find((a) => a.id === 'streak_30');

    expect(firstLog?.unlocked).toBe(true);
    expect(streak7?.unlocked).toBe(true);
    expect(streak30?.unlocked).toBe(false);

    // 7 * 25 (goal_hit) + 7 * 2 (streak) + 2 * 50 (2 achievements) = 175 + 14 + 100 = 289
    const xp = computeTotalXp([habit], logs, [], [], '2026-12-01');
    expect(xp).toBe(289);
  });
});
