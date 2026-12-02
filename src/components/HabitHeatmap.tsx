import { useMemo, useState } from 'react';
import { addDays, endOfWeek, format, subWeeks } from 'date-fns';
import { formatLocalDate, parseLocalDate } from '../logic/dates';
import { aggregateLogsByDate, dayStatus } from '../logic/streaks';
import type {
  DayStatus,
  FreezeUse,
  Habit,
  HabitLog,
  SkipNote,
  SkipReasonTag,
} from '../types/habit';

interface HabitHeatmapProps {
  habit: Habit;
  logs: HabitLog[];
  freezeUses: FreezeUse[];
  skipNotes?: SkipNote[];
  todayStr: string;
  weekStartsOn: 0 | 1;
  onSetSkipReason?: (
    habitId: string,
    date: string,
    reason: SkipReasonTag | null
  ) => Promise<void>;
}

const SKIP_REASONS: { id: SkipReasonTag; label: string }[] = [
  { id: 'exam', label: 'Exam' },
  { id: 'travel', label: 'Travel' },
  { id: 'sick', label: 'Sick' },
  { id: 'busy', label: 'Busy' },
  { id: 'tired', label: 'Tired' },
];

interface CellInfo {
  date: string;
  status: DayStatus;
  value: number;
  goal: number;
  isFuture: boolean;
}

const STATUS_LABEL: Record<DayStatus, string> = {
  goal_hit: 'Goal Hit',
  minimum_hit: 'Min Kept',
  frozen: 'Frozen',
  revived: 'Revived',
  missed: 'Missed',
};

export function HabitHeatmap({
  habit,
  logs,
  freezeUses,
  skipNotes = [],
  todayStr,
  weekStartsOn,
  onSetSkipReason,
}: HabitHeatmapProps) {
  const [selectedDate, setSelectedDate] = useState<string | null>(todayStr);

  const cells = useMemo(() => {
    const agg = aggregateLogsByDate(logs, habit.id);
    const todayDate = parseLocalDate(todayStr);
    const gridEnd = endOfWeek(todayDate, { weekStartsOn });
    const gridStart = addDays(subWeeks(gridEnd, 11), -6);

    const list: CellInfo[] = [];
    for (let i = 0; i < 84; i++) {
      const d = addDays(gridStart, i);
      const dateStr = formatLocalDate(d);
      const isFuture = dateStr > todayStr;
      const entry = agg.get(dateStr);
      const status = isFuture
        ? 'missed'
        : dayStatus(habit, dateStr, logs, freezeUses, agg);

      list.push({
        date: dateStr,
        status,
        value: entry?.totalValue ?? 0,
        goal: entry?.goalAtTime || habit.currentGoal,
        isFuture,
      });
    }
    return list;
  }, [habit, logs, freezeUses, todayStr, weekStartsOn]);

  const selectedCell = cells.find((c) => c.date === selectedDate && !c.isFuture);

  return (
    <div className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-white">12-Week Activity</h3>
        <div className="flex items-center gap-2.5 text-[10px] text-[#8E8E93]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-xs" style={{ backgroundColor: habit.color }} />
            Goal
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-xs bg-amber-500" />
            Min
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-xs bg-sky-400" />
            Frozen
          </span>
        </div>
      </div>

      {/* 7 rows x 12 columns flowing column-first */}
      <div className="grid grid-flow-col grid-rows-7 gap-1.5">
        {cells.map((cell) => {
          const isSelected = cell.date === selectedDate && !cell.isFuture;

          let bgStyle: string | undefined;
          let bgClass = 'bg-[#2C2C2E]';

          if (cell.isFuture) {
            bgClass = 'bg-transparent border border-dashed border-white/10 opacity-30';
          } else if (cell.status === 'frozen') {
            bgClass = 'bg-sky-400/80';
          } else if (cell.status === 'revived') {
            bgClass = 'bg-violet-400/80';
          } else if (cell.status === 'minimum_hit') {
            bgClass = 'bg-amber-500/85';
          } else if (cell.status === 'goal_hit') {
            const ratio = cell.goal > 0 ? cell.value / cell.goal : 1;
            const opacity = ratio >= 1.5 ? 1 : ratio >= 1.2 ? 0.88 : 0.74;
            bgStyle = habit.color;
            bgClass = '';
            return (
              <button
                key={cell.date}
                type="button"
                onClick={() => setSelectedDate(cell.date)}
                aria-label={`${cell.date}: ${cell.value} ${habit.unitLabel}`}
                className={`aspect-square w-full rounded-[5px] transition-transform active:scale-90 ${
                  isSelected ? 'ring-2 ring-white ring-offset-1 ring-offset-[#1C1C1E]' : ''
                }`}
                style={{ backgroundColor: bgStyle, opacity }}
              />
            );
          }

          return (
            <button
              key={cell.date}
              type="button"
              disabled={cell.isFuture}
              onClick={() => setSelectedDate(cell.date)}
              aria-label={`${cell.date}: ${cell.value} ${habit.unitLabel}`}
              className={`aspect-square w-full rounded-[5px] transition-transform active:scale-90 ${bgClass} ${
                isSelected ? 'ring-2 ring-white ring-offset-1 ring-offset-[#1C1C1E]' : ''
              }`}
            />
          );
        })}
      </div>

      {/* Selected Day Readout + 1-tap Skip Reason ("Why" annotation) */}
      <div className="mt-3 pt-2.5 border-t border-[#2C2C2E] space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          {selectedCell ? (
            <>
              <span className="text-[#8E8E93]">
                {format(parseLocalDate(selectedCell.date), 'EEE, MMM d')}
              </span>
              <span className="text-white font-medium tabular-nums">
                {habit.type === 'boolean'
                  ? STATUS_LABEL[selectedCell.status]
                  : `${selectedCell.value} / ${selectedCell.goal} ${habit.unitLabel} · ${STATUS_LABEL[selectedCell.status]}`}
              </span>
            </>
          ) : (
            <span className="text-[#8E8E93]">Tap any square to inspect</span>
          )}
        </div>

        {selectedCell &&
          selectedCell.status === 'missed' &&
          onSetSkipReason && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#8E8E93] mr-1">Why:</span>
              {SKIP_REASONS.map((tag) => {
                const activeReason = skipNotes.find(
                  (s) =>
                    s.habitId === habit.id && s.date === selectedCell.date
                )?.reason;
                const isSelectedTag = activeReason === tag.id;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() =>
                      void onSetSkipReason(
                        habit.id,
                        selectedCell.date,
                        isSelectedTag ? null : tag.id
                      )
                    }
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-medium border transition-colors ${
                      isSelectedTag
                        ? 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                        : 'bg-[#2C2C2E] border-[#3A3A3C] text-[#8E8E93]'
                    }`}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>
          )}
      </div>
    </div>
  );
}
