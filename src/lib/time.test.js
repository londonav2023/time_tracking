import { describe, it, expect } from 'vitest';
import { splitByDay, formatHMS, formatHM, weekRange, monthRange, addDays } from './time.js';
import { splitRuns, visualPieces, wrapLogical } from './bidi.js';

describe('time', () => {
  it('splits across midnight', () => {
    const start = new Date(2026, 11, 14, 23, 30, 0).getTime();
    const end = new Date(2026, 11, 15, 0, 45, 30).getTime();
    expect(splitByDay(start, end)).toEqual([
      { date: '2026-12-14', seconds: 1800 },
      { date: '2026-12-15', seconds: 2730 },
    ]);
  });
  it('same-day and multi-day', () => {
    const s = new Date(2026, 0, 1, 9).getTime();
    expect(splitByDay(s, s + 3600_500)).toEqual([{ date: '2026-01-01', seconds: 3600 }]);
    const segs = splitByDay(s, new Date(2026, 0, 3, 1).getTime());
    expect(segs.map((x) => x.date)).toEqual(['2026-01-01', '2026-01-02', '2026-01-03']);
    expect(segs.reduce((a, b) => a + b.seconds, 0)).toBe(40 * 3600);
  });
  it('formats', () => {
    expect(formatHMS(3725)).toBe('01:02:05');
    expect(formatHM(3725)).toBe('01:02');
    expect(formatHM(36000 * 3)).toBe('30:00');
  });
  it('ranges', () => {
    expect(weekRange('2026-12-16')).toEqual({ start: '2026-12-13', end: '2026-12-19' }); // Sun-Sat
    expect(monthRange('2026-02-10')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('bidi', () => {
  it('keeps numbers and dates LTR', () => {
    expect(splitRuns('עבדתי 03:45 שעות')).toEqual([
      { dir: 'R', text: 'עבדתי ' },
      { dir: 'L', text: '03:45' },
      { dir: 'R', text: ' שעות' },
    ]);
  });
  it('reverses Hebrew word order', () => {
    expect(visualPieces('שלום עולם')).toEqual(['עולם', ' ', 'שלום']);
    expect(visualPieces('בתאריך 2026-12-14 test')).toEqual(['2026-12-14 test', ' ', 'בתאריך']);
    expect(visualPieces('plain text')).toEqual(['plain text']);
  });
  it('wraps logically', () => {
    expect(wrapLogical('a bb ccc dddd', 6, (s) => s.length)).toEqual(['a bb', 'ccc', 'dddd']);
  });
});
