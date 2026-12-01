import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { BarChart3, CheckCircle2, Layers } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { parseLocalDate } from '../logic/dates';
import {
  computeCombinedHeatmap,
  computeConsistencyPercentage,
  computeMonthlyBars,
  computeWeeklyBars,
} from '../logic/overview';
import type { FreezeUse, Habit, HabitLog } from '../types/habit';

interface OverviewScreenProps {
  habits: Habit[];
  logs: HabitLog[];
  freezeUses: FreezeUse[];
  todayStr: string;
  weekStartsOn: 0 | 1;
  cutoffHour: number;
}

export function OverviewScreen({
  habits,
  logs,
  freezeUses,
  todayStr,
  weekStartsOn,
  cutoffHour,
}: OverviewScreenProps) {
  const [selectedDate, setSelectedDate] = useState<string | null>(todayStr);
  const [barMode, setBarMode] = useState<'weekly' | 'monthly'>('weekly');

  const activeHabits = habits.filter((h) => !h.archived);

  const consistency30 = useMemo(
    () =>
      computeConsistencyPercentage(
        habits,
        logs,
        freezeUses,
        todayStr,
        30,
        cutoffHour
      ),
    [habits, logs, freezeUses, todayStr, cutoffHour]
  );

  const cells = useMemo(
    () =>
      computeCombinedHeatmap(
        habits,
        logs,
        freezeUses,
        todayStr,
        weekStartsOn,
        cutoffHour
      ),
    [habits, logs, freezeUses, todayStr, weekStartsOn, cutoffHour]
  );

  const weeklyData = useMemo(
    () =>
      computeWeeklyBars(
        habits,
        logs,
        freezeUses,
        todayStr,
        8,
        weekStartsOn,
        cutoffHour
      ),
    [habits, logs, freezeUses, todayStr, weekStartsOn, cutoffHour]
  );

  const monthlyData = useMemo(
    () =>
      computeMonthlyBars(habits, logs, freezeUses, todayStr, 6, cutoffHour),
    [habits, logs, freezeUses, todayStr, cutoffHour]
  );

  const selectedCell = cells.find((c) => c.date === selectedDate && !c.isFuture);
  const chartSeries = barMode === 'weekly' ? weeklyData : monthlyData;

  return (
    <div className="px-4 pb-28 safe-top max-w-md mx-auto">
      <header className="pt-2 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-white">Overview</h1>
        <p className="text-xs text-[#8E8E93] mt-0.5">
          Combined consistency across all habits
        </p>
      </header>

      {activeHabits.length === 0 ? (
        <div className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-6 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 flex items-center justify-center text-indigo-400 mx-auto">
            <BarChart3 className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold text-white">No Habit Data Yet</h2>
          <p className="text-xs text-[#8E8E93]">
            Create a habit on Today to unlock your combined heatmap and consistency trends.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#1C1C1E] border border-[#2C2C2E] p-4">
              <div className="flex items-center gap-1.5 text-xs text-[#8E8E93]">
                <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
                30-Day Consistency
              </div>
              <div className="mt-1.5 text-2xl font-bold text-white tabular-nums">
                {consistency30}%
              </div>
            </div>

            <div className="rounded-2xl bg-[#1C1C1E] border border-[#2C2C2E] p-4">
              <div className="flex items-center gap-1.5 text-xs text-[#8E8E93]">
                <Layers className="w-3.5 h-3.5 text-sky-400" />
                Active Habits
              </div>
              <div className="mt-1.5 text-2xl font-bold text-white tabular-nums">
                {activeHabits.length}
                <span className="text-xs font-normal text-[#8E8E93] ml-1.5">
                  · {logs.length} logs
                </span>
              </div>
            </div>
          </div>

          {/* Combined 12-Week Heatmap */}
          <div className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white">
                Combined 12-Week Heatmap
              </h3>
              <span className="text-[11px] text-[#8E8E93]">All habits</span>
            </div>

            <div className="grid grid-flow-col grid-rows-7 gap-1.5">
              {cells.map((cell) => {
                const isSelected = cell.date === selectedDate && !cell.isFuture;
                let bgClass = 'bg-[#2C2C2E]';
                let opacity = 1;

                if (cell.isFuture) {
                  bgClass = 'bg-transparent border border-dashed border-white/10 opacity-30';
                } else if (cell.ratio > 0) {
                  bgClass = 'bg-indigo-500';
                  opacity = cell.ratio >= 1 ? 1 : cell.ratio >= 0.6 ? 0.72 : 0.42;
                }

                return (
                  <button
                    key={cell.date}
                    type="button"
                    disabled={cell.isFuture}
                    onClick={() => setSelectedDate(cell.date)}
                    aria-label={`${cell.date}: ${cell.completedCount} of ${cell.activeCount}`}
                    className={`aspect-square w-full rounded-[5px] transition-transform active:scale-90 ${bgClass} ${
                      isSelected
                        ? 'ring-2 ring-white ring-offset-1 ring-offset-[#1C1C1E]'
                        : ''
                    }`}
                    style={cell.ratio > 0 && !cell.isFuture ? { opacity } : undefined}
                  />
                );
              })}
            </div>

            <div className="mt-3 pt-2.5 border-t border-[#2C2C2E] flex items-center justify-between text-xs">
              {selectedCell ? (
                <>
                  <span className="text-[#8E8E93]">
                    {format(parseLocalDate(selectedCell.date), 'EEE, MMM d')}
                  </span>
                  <span className="text-white font-medium tabular-nums">
                    {selectedCell.completedCount} / {selectedCell.activeCount} habits kept
                  </span>
                </>
              ) : (
                <span className="text-[#8E8E93]">Tap any square to inspect</span>
              )}
            </div>
          </div>

          {/* Weekly / Monthly Volume Bars */}
          <div className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-white">Habit-Days Kept</h3>
              <div className="inline-flex rounded-xl bg-[#2C2C2E] p-0.5 border border-[#3A3A3C]">
                {(['weekly', 'monthly'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setBarMode(mode)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                      barMode === mode
                        ? 'bg-indigo-500 text-white'
                        : 'text-[#8E8E93]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartSeries}
                  margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
                >
                  <CartesianGrid stroke="#2C2C2E" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#8E8E93', fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#8E8E93', fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(99, 102, 241, 0.08)' }}
                    contentStyle={{
                      backgroundColor: '#2C2C2E',
                      border: '1px solid #3A3A3C',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#fff',
                    }}
                  />
                  <Bar
                    dataKey="completedHabits"
                    name="Habit-days"
                    fill="#6366F1"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
