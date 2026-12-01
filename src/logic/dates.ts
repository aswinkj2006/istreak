import { addDays, differenceInCalendarDays, format, parse, subDays } from 'date-fns';

/**
 * Returns the effective local calendar date (YYYY-MM-DD) for a given timestamp
 * and day cutoff hour. If the local hour is before `cutoffHour`, the timestamp
 * counts toward the previous calendar day.
 */
export function effectiveDate(now: Date, cutoffHour: number): string {
  const clampedCutoff = Math.max(0, Math.min(23, Math.floor(cutoffHour)));
  const adjusted = now.getHours() < clampedCutoff ? subDays(now, 1) : now;
  return format(adjusted, 'yyyy-MM-dd');
}

export function parseLocalDate(dateStr: string): Date {
  return parse(dateStr, 'yyyy-MM-dd', new Date());
}

export function formatLocalDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function addDaysLocal(dateStr: string, days: number): string {
  return formatLocalDate(addDays(parseLocalDate(dateStr), days));
}

export function daysBetweenLocal(startStr: string, endStr: string): number {
  return differenceInCalendarDays(parseLocalDate(endStr), parseLocalDate(startStr));
}

/**
 * Returns `n` consecutive local YYYY-MM-DD strings ending on `endDateStr`,
 * ordered oldest to newest.
 */
export function getLastNDays(endDateStr: string, n: number): string[] {
  if (n <= 0) return [];
  const result: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    result.push(addDaysLocal(endDateStr, -i));
  }
  return result;
}
