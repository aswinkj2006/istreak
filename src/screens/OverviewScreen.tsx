import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Clock,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  computeConsistencyRates,
  computeCrossHabitInsights,
  computeGoalAttainmentPct,
  computeGoalStability,
  computeLogTimeDistribution,
  computeMonthlyReport,
  computeRecoveryTime,
  computeStreakBreakAnalysis,
  computeVolumeTrend,
  computeWeekdayPattern,
  computeWeeklyReview,
  formatMonthTitle,
} from '../logic/analytics';
import { parseLocalDate } from '../logic/dates';
import { computeCombinedHeatmap, computeMonthlyBars } from '../logic/overview';
import type {
  FreezeUse,
  GoalHistoryEntry,
  Habit,
  HabitLog,
  ReviveUse,
  SkipNote,
} from '../types/habit';

interface OverviewScreenProps {
  habits: Habit[];
  logs: HabitLog[];
  freezeUses: FreezeUse[];
  reviveUses: ReviveUse[];
  goalHistory: GoalHistoryEntry[];
  skipNotes: SkipNote[];
  todayStr: string;
  weekStartsOn: 0 | 1;
  cutoffHour: number;
}

export function OverviewScreen({
  habits,
  logs,
  freezeUses,
  reviveUses,
  goalHistory,
  skipNotes,
  todayStr,
  weekStartsOn,
  cutoffHour,
}: OverviewScreenProps) {
  const [selectedDate, setSelectedDate] = useState<string | null>(todayStr);
  const [barMode, setBarMode] = useState<'weekly' | 'monthly'>('weekly');

  const activeHabits = habits.filter((h) => !h.archived);

  const consistency = useMemo(
    () =>
      computeConsistencyRates(
        habits,
        logs,
        freezeUses,
        reviveUses,
        todayStr,
        cutoffHour
      ),
    [habits, logs, freezeUses, reviveUses, todayStr, cutoffHour]
  );

  const attainmentPct = useMemo(
    () => computeGoalAttainmentPct(habits, logs, todayStr, 30),
    [habits, logs, todayStr]
  );

  const recovery = useMemo(
    () =>
      computeRecoveryTime(
        habits,
        logs,
        freezeUses,
        reviveUses,
        todayStr,
        cutoffHour
      ),
    [habits, logs, freezeUses, reviveUses, todayStr, cutoffHour]
  );

  const weekday = useMemo(
    () =>
      computeWeekdayPattern(
        habits,
        logs,
        freezeUses,
        reviveUses,
        todayStr,
        weekStartsOn,
        cutoffHour
      ),
    [habits, logs, freezeUses, reviveUses, todayStr, weekStartsOn, cutoffHour]
  );

  const weeklyTrendData = useMemo(
    () =>
      computeVolumeTrend(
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
    () => computeMonthlyBars(habits, logs, freezeUses, todayStr, 6, cutoffHour),
    [habits, logs, freezeUses, todayStr, cutoffHour]
  );

  const stability = useMemo(
    () => computeGoalStability(goalHistory),
    [goalHistory]
  );

  const breakStats = useMemo(
    () =>
      computeStreakBreakAnalysis(
        habits,
        logs,
        freezeUses,
        reviveUses,
        todayStr,
        cutoffHour
      ),
    [habits, logs, freezeUses, reviveUses, todayStr, cutoffHour]
  );

  const logTime = useMemo(() => computeLogTimeDistribution(logs), [logs]);

  const crossHabit = useMemo(
    () =>
      computeCrossHabitInsights(
        habits,
        logs,
        freezeUses,
        reviveUses,
        todayStr,
        cutoffHour,
        14
      ),
    [habits, logs, freezeUses, reviveUses, todayStr, cutoffHour]
  );

  const weeklyReview = useMemo(
    () =>
      computeWeeklyReview(
        habits,
        logs,
        freezeUses,
        reviveUses,
        todayStr,
        weekStartsOn,
        cutoffHour
      ),
    [habits, logs, freezeUses, reviveUses, todayStr, weekStartsOn, cutoffHour]
  );

  const monthlyReport = useMemo(
    () =>
      computeMonthlyReport(
        habits,
        logs,
        freezeUses,
        reviveUses,
        todayStr,
        cutoffHour
      ),
    [habits, logs, freezeUses, reviveUses, todayStr, cutoffHour]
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

  const selectedCell = cells.find((c) => c.date === selectedDate && !c.isFuture);
  const selectedSkipReasons = selectedCell
    ? skipNotes.filter((s) => s.date === selectedCell.date)
    : [];

  return (
    <div className="px-4 pb-28 safe-top max-w-md mx-auto">
      <header className="pt-2 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-white">Overview</h1>
        <p className="text-xs text-[#8E8E93] mt-0.5">
          Consistency, patterns, and recovery analytics
        </p>
      </header>

      {activeHabits.length === 0 ? (
        <div className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-6 text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 flex items-center justify-center text-indigo-400 mx-auto">
            <BarChart3 className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold text-white">No Habit Data Yet</h2>
          <p className="text-xs text-[#8E8E93]">
            Create a habit to unlock consistency rates, weekday patterns, and trends.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Predictive Warning Banner */}
          {weekday.predictiveWarning && (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/35 p-3.5 flex items-start gap-2.5 text-xs text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{weekday.predictiveWarning}</span>
            </div>
          )}

          {/* Weekly Review Card (3 numbers) */}
          <section className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Weekly Review</h2>
              <span className="text-[11px] text-[#8E8E93]">Last 7 days</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-2xl bg-[#2C2C2E]/70 p-3">
                <div className="text-[11px] text-[#8E8E93]">Goal Hit</div>
                <div className="mt-1 text-xl font-bold text-white tabular-nums">
                  {weeklyReview.consistencyPct}%
                </div>
              </div>
              <div className="rounded-2xl bg-[#2C2C2E]/70 p-3">
                <div className="text-[11px] text-[#8E8E93]">Vol Change</div>
                <div className="mt-1 text-xl font-bold text-white tabular-nums">
                  {weeklyReview.volumeDeltaPct === null
                    ? '—'
                    : `${weeklyReview.volumeDeltaPct >= 0 ? '+' : ''}${weeklyReview.volumeDeltaPct}%`}
                </div>
              </div>
              <div className="rounded-2xl bg-[#2C2C2E]/70 p-3">
                <div className="text-[11px] text-[#8E8E93]">Weakest</div>
                <div className="mt-1 text-sm font-bold text-white truncate">
                  {weeklyReview.weakestDay ?? '—'}
                </div>
              </div>
            </div>
          </section>

          {/* Consistency (7/30/90), Goal Attainment & Recovery Time */}
          <section className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl bg-[#1C1C1E] border border-[#2C2C2E] p-3.5">
              <div className="text-[11px] text-[#8E8E93]">7 / 30 / 90d</div>
              <div className="mt-1.5 text-xs font-bold text-white tabular-nums">
                {consistency.d7}% · {consistency.d30}% · {consistency.d90}%
              </div>
            </div>
            <div className="rounded-2xl bg-[#1C1C1E] border border-[#2C2C2E] p-3.5">
              <div className="text-[11px] text-[#8E8E93]">Attainment</div>
              <div className="mt-1 text-lg font-bold text-white tabular-nums">
                {attainmentPct !== null ? `${attainmentPct}%` : '—'}
              </div>
            </div>
            <div className="rounded-2xl bg-[#1C1C1E] border border-[#2C2C2E] p-3.5">
              <div className="text-[11px] text-[#8E8E93]">Recovery</div>
              <div className="mt-1 text-lg font-bold text-white tabular-nums">
                {recovery.avgDays !== null ? `${recovery.avgDays}d` : '—'}
              </div>
            </div>
          </section>

          {/* Combined 12-Week Heatmap */}
          <section className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4">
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

            <div className="mt-3 pt-2.5 border-t border-[#2C2C2E] space-y-1 text-xs">
              {selectedCell ? (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-[#8E8E93]">
                      {format(parseLocalDate(selectedCell.date), 'EEE, MMM d')}
                    </span>
                    <span className="text-white font-medium tabular-nums">
                      {selectedCell.completedCount} / {selectedCell.activeCount} habits kept
                    </span>
                  </div>
                  {selectedSkipReasons.length > 0 && (
                    <div className="text-[11px] text-rose-300 capitalize">
                      Skip reasons:{' '}
                      {selectedSkipReasons.map((s) => s.reason).join(', ')}
                    </div>
                  )}
                </>
              ) : (
                <span className="text-[#8E8E93]">Tap any square to inspect</span>
              )}
            </div>
          </section>

          {/* Volume Trend (Weekly Bars + Trend Line / Monthly) */}
          <section className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-indigo-400" />
                <h3 className="text-sm font-semibold text-white">Volume Trend</h3>
              </div>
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
                {barMode === 'weekly' ? (
                  <ComposedChart
                    data={weeklyTrendData}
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
                    <Line
                      type="monotone"
                      dataKey="trend"
                      name="Trend"
                      stroke="#38BDF8"
                      strokeWidth={2}
                      dot={false}
                    />
                  </ComposedChart>
                ) : (
                  <BarChart
                    data={monthlyData}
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
                )}
              </ResponsiveContainer>
            </div>
          </section>

          {/* Weekday Pattern */}
          <section className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white">Weekday Hit Rate</h3>
              <span className="text-[11px] text-[#8E8E93]">Last 90d</span>
            </div>
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={weekday.points}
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
                    domain={[0, 100]}
                    tick={{ fill: '#8E8E93', fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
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
                  <Bar
                    dataKey="hitRatePct"
                    name="Hit %"
                    fill="#10B981"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Log Time Distribution */}
          <section className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-sky-400" />
                <h3 className="text-sm font-semibold text-white">Log Time</h3>
              </div>
              <span className="text-xs text-sky-400 font-medium">
                {logTime.peakBucket ? `Peak: ${logTime.peakBucket}` : 'No logs yet'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {logTime.buckets.map((b) => (
                <div
                  key={b.label}
                  className="rounded-2xl bg-[#2C2C2E]/70 p-2.5 text-center"
                >
                  <div className="text-base font-bold text-white tabular-nums">
                    {b.count}
                  </div>
                  <div className="text-[10px] text-[#8E8E93] mt-0.5 truncate">
                    {b.label}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Goal Stability & Streak-Break Analysis */}
          <section className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-[#1C1C1E] border border-[#2C2C2E] p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs text-[#8E8E93]">
                <Activity className="w-3.5 h-3.5 text-indigo-400" />
                Goal Stability
              </div>
              <div className="text-sm font-semibold text-white tabular-nums">
                {stability.avgDaysAtLevel !== null
                  ? `${stability.avgDaysAtLevel}d avg level`
                  : 'Steady'}
              </div>
              <div className="text-[11px] text-[#8E8E93] tabular-nums">
                Reversals: {stability.reversalRatePct}% ({stability.rampUps}↑ / {stability.rampDowns}↓)
              </div>
            </div>

            <div className="rounded-2xl bg-[#1C1C1E] border border-[#2C2C2E] p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs text-[#8E8E93]">
                <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                Streak Breaks
              </div>
              <div className="text-sm font-semibold text-white tabular-nums">
                {breakStats.totalBreaks} total
                {breakStats.topBreakWeekday ? ` · ${breakStats.topBreakWeekday}` : ''}
              </div>
              <div className="text-[11px] text-[#8E8E93] tabular-nums">
                {breakStats.minimumHitBeforeBreakPct}% after Min-Kept day
              </div>
            </div>
          </section>

          {/* Cross-Habit Canary (with sample-size guard) */}
          <section className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4 space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Cross-Habit Canary</h3>
              <span className="text-[11px] text-[#8E8E93] tabular-nums">
                {crossHabit.sharedDays} / {crossHabit.minSampleDays}d sample
              </span>
            </div>
            {crossHabit.ready ? (
              <p className="text-xs text-[#E5E5EA]">
                {crossHabit.canaryHabitName
                  ? `${crossHabit.canaryHabitName} tends to break first when you are overloaded.`
                  : 'No single habit breaks more often than others yet.'}
              </p>
            ) : (
              <p className="text-xs text-[#8E8E93]">
                Needs at least {crossHabit.minSampleDays} shared days across 2+ habits before reporting patterns.
              </p>
            )}
          </section>

          {/* Monthly Report */}
          <section className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                Monthly Report · {formatMonthTitle(todayStr)}
              </h3>
              <span className="text-xs font-medium text-indigo-400 tabular-nums">
                {monthlyReport.logsThisMonth} logs
              </span>
            </div>
            <div className="flex items-baseline gap-3">
              <span className="text-2xl font-bold text-white tabular-nums">
                {monthlyReport.thisMonthPct}%
              </span>
              <span className="text-xs text-[#8E8E93] tabular-nums">
                {monthlyReport.deltaPct !== null
                  ? `${monthlyReport.deltaPct >= 0 ? '+' : ''}${monthlyReport.deltaPct}% vs last month (${monthlyReport.lastMonthPct}%)`
                  : 'First month tracked'}
              </span>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
