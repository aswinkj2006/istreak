import { useMemo } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronLeft,
  Flame,
  Pencil,
  Sliders,
  Snowflake,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { format } from 'date-fns';
import { getLastNDays, parseLocalDate } from '../logic/dates';
import {
  aggregateLogsByDate,
  currentStreak,
  longestStreak,
  personalRecord,
  totalVolume,
} from '../logic/streaks';
import type {
  FreezeUse,
  GoalHistoryEntry,
  Habit,
  HabitLog,
  SkipNote,
  SkipReasonTag,
} from '../types/habit';
import { HabitHeatmap } from '../components/HabitHeatmap';
import { HabitVectorIcon } from '../components/VectorIcons';

interface HabitDetailScreenProps {
  habit: Habit;
  logs: HabitLog[];
  freezeUses: FreezeUse[];
  skipNotes: SkipNote[];
  goalHistory: GoalHistoryEntry[];
  todayStr: string;
  weekStartsOn: 0 | 1;
  onBack: () => void;
  onEdit: () => void;
  onSetSkipReason: (
    habitId: string,
    date: string,
    reason: SkipReasonTag | null
  ) => Promise<void>;
}

export function HabitDetailScreen({
  habit,
  logs,
  freezeUses,
  skipNotes,
  goalHistory,
  todayStr,
  weekStartsOn,
  onBack,
  onEdit,
  onSetSkipReason,
}: HabitDetailScreenProps) {
  const habitLogs = useMemo(
    () => logs.filter((l) => l.habitId === habit.id),
    [logs, habit.id]
  );

  const { streak } = currentStreak(habit, todayStr, logs, freezeUses);
  const bestStreak = longestStreak(habit, todayStr, logs, freezeUses);
  const volume = totalVolume(habit.id, logs);
  const pr = personalRecord(habit.id, logs);

  const chartData = useMemo(() => {
    const agg = aggregateLogsByDate(logs, habit.id);
    const days = getLastNDays(todayStr, 30);
    return days.map((d) => {
      const entry = agg.get(d);
      return {
        dateLabel: format(parseLocalDate(d), 'M/d'),
        value: entry?.totalValue ?? 0,
        goal: entry?.goalAtTime || habit.currentGoal,
      };
    });
  }, [logs, habit.id, habit.currentGoal, todayStr]);

  const timeline = useMemo(
    () =>
      goalHistory
        .filter((g) => g.habitId === habit.id)
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)),
    [goalHistory, habit.id]
  );

  const notes = useMemo(
    () =>
      habitLogs
        .filter((l) => l.note && l.note.trim().length > 0)
        .sort((a, b) => b.createdAt - a.createdAt),
    [habitLogs]
  );

  return (
    <div className="px-4 pb-28 safe-top max-w-md mx-auto">
      {/* Top Nav */}
      <header className="flex items-center justify-between pt-2 pb-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Today"
          className="w-11 h-11 rounded-full bg-[#1C1C1E] border border-[#2C2C2E] flex items-center justify-center text-white active:scale-95"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 min-w-0 px-2">
          <div
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${habit.color}22`, color: habit.color }}
          >
            <HabitVectorIcon icon={habit.icon} className="w-4 h-4" />
          </div>
          <h1 className="text-lg font-bold text-white truncate">{habit.name}</h1>
        </div>

        <button
          type="button"
          onClick={onEdit}
          aria-label="Edit habit"
          className="w-11 h-11 rounded-full bg-[#1C1C1E] border border-[#2C2C2E] flex items-center justify-center text-white active:scale-95"
        >
          <Pencil className="w-4 h-4" />
        </button>
      </header>

      <div className="space-y-4">
        {/* 4-Stat Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-[#1C1C1E] border border-[#2C2C2E] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[#8E8E93]">
              <Flame className="w-3.5 h-3.5 text-indigo-400" />
              Current Streak
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-white tabular-nums">
                {streak}d
              </span>
              {habit.freezesAvailable > 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-sky-400 tabular-nums">
                  <Snowflake className="w-3.5 h-3.5" />
                  {habit.freezesAvailable}
                </span>
              )}
            </div>
          </div>

          <div className="rounded-2xl bg-[#1C1C1E] border border-[#2C2C2E] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[#8E8E93]">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              Longest Streak
            </div>
            <div className="mt-1 text-2xl font-bold text-white tabular-nums">
              {bestStreak}d
            </div>
          </div>

          <div className="rounded-2xl bg-[#1C1C1E] border border-[#2C2C2E] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[#8E8E93]">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              Total Volume
            </div>
            <div className="mt-1 text-xl font-bold text-white tabular-nums truncate">
              {volume} <span className="text-xs font-normal text-[#8E8E93]">{habit.unitLabel}</span>
            </div>
          </div>

          <div className="rounded-2xl bg-[#1C1C1E] border border-[#2C2C2E] p-3.5">
            <div className="flex items-center gap-1.5 text-xs text-[#8E8E93]">
              <Zap className="w-3.5 h-3.5 text-violet-400" />
              Personal Record
            </div>
            <div className="mt-1 text-xl font-bold text-white tabular-nums truncate">
              {pr} <span className="text-xs font-normal text-[#8E8E93]">{habit.unitLabel}</span>
            </div>
          </div>
        </div>

        {/* 12-Week Heatmap */}
        <HabitHeatmap
          habit={habit}
          logs={logs}
          freezeUses={freezeUses}
          skipNotes={skipNotes}
          todayStr={todayStr}
          weekStartsOn={weekStartsOn}
          onSetSkipReason={onSetSkipReason}
        />

        {/* 30-Day Value vs Goal Line Chart */}
        <div className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-white">30-Day Value vs Goal</h3>
            <span className="text-[11px] text-[#8E8E93]">
              Goal: {habit.currentGoal} {habit.unitLabel}
            </span>
          </div>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
                <CartesianGrid stroke="#2C2C2E" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fill: '#8E8E93', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  interval={6}
                />
                <YAxis
                  tick={{ fill: '#8E8E93', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#2C2C2E',
                    border: '1px solid #3A3A3C',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: '#fff',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="goal"
                  stroke="#8E8E93"
                  strokeDasharray="4 4"
                  strokeWidth={1.5}
                  dot={false}
                  name="Goal"
                />
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke={habit.color}
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 4, fill: habit.color }}
                  name={habit.unitLabel}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Goal History Timeline */}
        <div className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4">
          <h3 className="text-sm font-semibold text-white mb-3">Goal History</h3>
          {timeline.length === 0 ? (
            <p className="text-xs text-[#8E8E93]">
              No goal adjustments yet. Currently {habit.currentGoal} {habit.unitLabel}/day.
            </p>
          ) : (
            <div className="space-y-2.5">
              {timeline.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-[#2C2C2E] last:border-b-0"
                >
                  <div className="flex items-center gap-2">
                    {entry.reason === 'ramp_up' && (
                      <ArrowUpRight className="w-4 h-4 text-emerald-400" />
                    )}
                    {entry.reason === 'ramp_down' && (
                      <ArrowDownRight className="w-4 h-4 text-amber-400" />
                    )}
                    {entry.reason === 'manual' && (
                      <Sliders className="w-4 h-4 text-indigo-400" />
                    )}
                    <span className="text-white font-medium tabular-nums">
                      {entry.oldGoal} → {entry.newGoal} {habit.unitLabel}
                    </span>
                  </div>
                  <span className="text-[#8E8E93]">
                    {format(parseLocalDate(entry.date), 'MMM d')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Notes List */}
        <div className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4">
          <h3 className="text-sm font-semibold text-white mb-3">Notes</h3>
          {notes.length === 0 ? (
            <p className="text-xs text-[#8E8E93]">
              Add notes when logging custom values to track context.
            </p>
          ) : (
            <div className="space-y-2.5">
              {notes.map((log) => (
                <div
                  key={log.id}
                  className="rounded-2xl bg-[#2C2C2E]/70 p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between text-[#8E8E93]">
                    <span>{format(parseLocalDate(log.date), 'MMM d, yyyy')}</span>
                    <span className="tabular-nums text-white/80 font-medium">
                      +{log.value} {habit.unitLabel}
                    </span>
                  </div>
                  <p className="text-white leading-relaxed">{log.note}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
