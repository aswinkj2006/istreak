import { useState } from 'react';
import { format } from 'date-fns';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Loader2,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { db } from '../db/database';
import { buildInsightsPayload } from '../logic/insightsSummary';
import type {
  AppSettings,
  FreezeUse,
  GoalHistoryEntry,
  Habit,
  HabitLog,
  InsightsResponse,
  ReviveUse,
} from '../types/habit';

interface InsightsScreenProps {
  habits: Habit[];
  logs: HabitLog[];
  freezeUses: FreezeUse[];
  reviveUses: ReviveUse[];
  goalHistory: GoalHistoryEntry[];
  settings: AppSettings;
  todayStr: string;
}

export function InsightsScreen({
  habits,
  logs,
  freezeUses,
  reviveUses,
  goalHistory,
  settings,
  todayStr,
}: InsightsScreenProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeHabits = habits.filter((h) => !h.archived);
  const cached = settings.cachedInsights;

  const handleGenerate = async () => {
    setError(null);

    if (!settings.aiEnabled) {
      setError('AI Insights are turned off in Settings.');
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setError('You are offline. Connect to the internet to generate fresh insights.');
      return;
    }

    setLoading(true);
    try {
      const payload = buildInsightsPayload(
        habits,
        logs,
        freezeUses,
        goalHistory,
        todayStr,
        settings.dayCutoffHour,
        reviveUses,
        settings.weekStartsOn
      );

      const response = await fetch('/api/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = (await response.json()) as Partial<InsightsResponse> & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(json.error || `Server error (${response.status})`);
      }

      const data: InsightsResponse = {
        wentWell: Array.isArray(json.wentWell) ? json.wentWell : [],
        slipped: Array.isArray(json.slipped) ? json.slipped : [],
        patterns: Array.isArray(json.patterns) ? json.patterns : [],
        suggestion: typeof json.suggestion === 'string' ? json.suggestion : '',
      };

      await db.settings.update('default', {
        cachedInsights: {
          generatedAt: new Date().toISOString(),
          data,
        },
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach /api/insights. Try again later.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="px-4 pb-28 safe-top max-w-md mx-auto">
      <header className="pt-2 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-white">Insights</h1>
        <p className="text-xs text-[#8E8E93] mt-0.5">
          Summarized 30-day analysis · Private & grounded in your numbers
        </p>
      </header>

      <div className="space-y-4">
        {/* Generate Action Card */}
        <div className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4 space-y-3">
          <button
            type="button"
            disabled={loading || activeHabits.length === 0 || !settings.aiEnabled}
            onClick={handleGenerate}
            className="w-full h-12 rounded-2xl bg-indigo-500 disabled:opacity-45 text-white font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing 30-day summary...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate Weekly Insights
              </>
            )}
          </button>

          {!settings.aiEnabled && (
            <p className="text-xs text-amber-400 text-center">
              AI Insights are disabled. Enable them in Settings to generate a report.
            </p>
          )}

          {activeHabits.length === 0 && (
            <p className="text-xs text-[#8E8E93] text-center">
              Add at least one habit on Today before generating insights.
            </p>
          )}

          {cached && (
            <p className="text-[11px] text-[#8E8E93] text-center">
              Last updated {format(new Date(cached.generatedAt), 'MMM d, h:mm a')}
            </p>
          )}
        </div>

        {/* Error / Offline Banner */}
        {error && (
          <div className="rounded-2xl bg-rose-500/15 border border-rose-500/35 p-3.5 flex items-start gap-2.5 text-xs text-rose-200">
            {typeof navigator !== 'undefined' && !navigator.onLine ? (
              <WifiOff className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            )}
            <span>{error}</span>
          </div>
        )}

        {/* Cached / Fresh Insights Display */}
        {cached ? (
          <div className="space-y-3">
            {cached.data.suggestion && (
              <div className="rounded-3xl bg-indigo-500/15 border border-indigo-500/35 p-4 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  Suggested Focus
                </div>
                <p className="text-sm text-white leading-relaxed">
                  {cached.data.suggestion}
                </p>
              </div>
            )}

            <InsightSection
              title="What Went Well"
              items={cached.data.wentWell}
              icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            />

            <InsightSection
              title="What Slipped"
              items={cached.data.slipped}
              icon={<AlertCircle className="w-4 h-4 text-amber-400" />}
            />

            <InsightSection
              title="Weekday Patterns"
              items={cached.data.patterns}
              icon={<CalendarDays className="w-4 h-4 text-sky-400" />}
            />
          </div>
        ) : (
          <div className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-6 text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 flex items-center justify-center text-indigo-400 mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="text-base font-semibold text-white">No Insights Yet</h2>
            <p className="text-xs text-[#8E8E93] leading-relaxed">
              Only summarized counts, streaks, and weekday averages are sent — never raw logs or notes.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function InsightSection({
  title,
  items,
  icon,
}: {
  title: string;
  items: string[];
  icon: React.ReactNode;
}) {
  if (items.length === 0) return null;
  return (
    <div className="rounded-3xl bg-[#1C1C1E] border border-[#2C2C2E] p-4 space-y-2.5">
      <div className="flex items-center gap-2 text-sm font-semibold text-white">
        {icon}
        {title}
      </div>
      <ul className="space-y-2">
        {items.map((item, idx) => (
          <li
            key={idx}
            className="text-xs text-[#E5E5EA] leading-relaxed pl-3 border-l-2 border-[#3A3A3C]"
          >
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
