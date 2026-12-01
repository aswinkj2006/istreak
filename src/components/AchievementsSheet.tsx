import { X } from 'lucide-react';
import type { AchievementDef, LevelInfo } from '../types/habit';
import { AchievementVector, LevelBadgeVector } from './VectorIcons';

interface AchievementsSheetProps {
  levelInfo: LevelInfo;
  achievements: AchievementDef[];
  onClose: () => void;
}

export function AchievementsSheet({
  levelInfo,
  achievements,
  onClose,
}: AchievementsSheetProps) {
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-md max-h-[88dvh] flex flex-col rounded-t-3xl bg-[#1C1C1E] border-t border-[#3A3A3C] animate-sheet-up">
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-[#2C2C2E]">
          <h2 className="text-lg font-semibold text-white">Levels & Achievements</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 rounded-full bg-[#2C2C2E] flex items-center justify-center text-[#8E8E93] active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 safe-bottom">
          <div className="rounded-2xl bg-[#2C2C2E]/70 border border-[#3A3A3C] p-4 flex items-center gap-4">
            <LevelBadgeVector tierId={levelInfo.tierId} className="w-14 h-14 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline justify-between">
                <span className="text-base font-bold text-white">
                  Level {levelInfo.level} · {levelInfo.title}
                </span>
                <span className="text-xs font-medium text-indigo-400 tabular-nums">
                  {levelInfo.xp} XP
                </span>
              </div>
              <div className="mt-2 h-2 rounded-full bg-black/50 overflow-hidden">
                <div
                  className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                  style={{ width: `${Math.round(levelInfo.progress * 100)}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-[#8E8E93] tabular-nums">
                {levelInfo.nextLevelXp - levelInfo.xp} XP to Level {levelInfo.level + 1}
              </p>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-medium uppercase tracking-wider text-[#8E8E93]">
                Badges
              </h3>
              <span className="text-xs text-[#8E8E93] tabular-nums">
                {unlockedCount} / {achievements.length} unlocked
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {achievements.map((item) => (
                <div
                  key={item.id}
                  className={`rounded-2xl p-3.5 border transition-colors ${
                    item.unlocked
                      ? 'bg-[#2C2C2E]/80 border-indigo-500/40'
                      : 'bg-[#141416] border-[#2C2C2E] opacity-55'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center mb-2.5 ${
                      item.unlocked ? 'bg-indigo-500/15' : 'bg-[#2C2C2E]'
                    }`}
                  >
                    <AchievementVector id={item.id} unlocked={item.unlocked} />
                  </div>
                  <div className="text-sm font-semibold text-white">{item.title}</div>
                  <div className="text-[11px] text-[#8E8E93] mt-0.5 leading-snug">
                    {item.description}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
