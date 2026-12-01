import { describe, expect, it } from 'vitest';
import {
  addDaysLocal,
  daysBetweenLocal,
  effectiveDate,
  getLastNDays,
} from '../dates';

describe('dates logic', () => {
  it('uses previous calendar day when local hour < cutoffHour', () => {
    // 1:30 AM local time on Dec 2, with cutoffHour = 4 -> Dec 1
    const earlyMorning = new Date(2026, 11, 2, 1, 30, 0);
    expect(effectiveDate(earlyMorning, 4)).toBe('2026-12-01');
  });

  it('uses current calendar day when local hour >= cutoffHour', () => {
    const atCutoff = new Date(2026, 11, 2, 4, 0, 0);
    expect(effectiveDate(atCutoff, 4)).toBe('2026-12-02');

    const evening = new Date(2026, 11, 2, 23, 59, 0);
    expect(effectiveDate(evening, 4)).toBe('2026-12-02');
  });

  it('handles month and year boundaries correctly on day cutoff', () => {
    const newYearEarly = new Date(2026, 0, 1, 2, 15, 0);
    expect(effectiveDate(newYearEarly, 4)).toBe('2025-12-31');
  });

  it('computes addDaysLocal and daysBetweenLocal accurately', () => {
    expect(addDaysLocal('2026-12-01', -1)).toBe('2026-11-30');
    expect(addDaysLocal('2026-12-01', 7)).toBe('2026-12-08');
    expect(daysBetweenLocal('2026-11-25', '2026-12-01')).toBe(6);
  });

  it('returns n consecutive days ending on endDateStr', () => {
    expect(getLastNDays('2026-12-03', 3)).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
    ]);
    expect(getLastNDays('2026-12-03', 0)).toEqual([]);
  });
});
