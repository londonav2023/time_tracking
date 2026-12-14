// Date & duration helpers. All durations are integer seconds; formatting only
// happens at the presentation / export layer (see spec §2).

const pad = (n) => String(n).padStart(2, '0');

/** Local calendar date of a Date / ms timestamp as YYYY-MM-DD. */
export function toDateStr(d) {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

/** Parse YYYY-MM-DD as a local-midnight Date. */
export function parseDateStr(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayStr() {
  return toDateStr(new Date());
}

export function addDays(dateStr, n) {
  const d = parseDateStr(dateStr);
  d.setDate(d.getDate() + n);
  return toDateStr(d);
}

/** 3725 -> "01:02:05" */
export function formatHMS(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** 3725 -> "01:02" (rounded to nearest minute) */
export function formatHM(totalSeconds) {
  const m = Math.round(Math.max(0, totalSeconds) / 60);
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** Decimal hours, e.g. for KPI cards: 5400 -> "1.5" */
export function formatHours(totalSeconds) {
  return (Math.round((totalSeconds / 3600) * 10) / 10).toString();
}

/**
 * Split an elapsed interval into per-local-calendar-day segments
 * (midnight rollover, spec §3 edge case 1). Works for any number of days and
 * across DST changes, since boundaries are computed as real local midnights.
 * @returns {{date: string, seconds: number}[]}
 */
export function splitByDay(startMs, endMs) {
  const out = [];
  if (!(endMs > startMs)) return out;
  let cur = startMs;
  while (cur < endMs) {
    const d = new Date(cur);
    const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    const segEnd = Math.min(nextMidnight, endMs);
    // Round per segment boundary using whole seconds since the start so the
    // segments always add up to the exact total.
    const a = Math.floor((cur - startMs) / 1000);
    const b = Math.floor((segEnd - startMs) / 1000);
    if (b - a > 0) out.push({ date: toDateStr(d), seconds: b - a });
    cur = segEnd;
  }
  return out;
}

/** Sunday–Saturday week containing dateStr. */
export function weekRange(dateStr) {
  const d = parseDateStr(dateStr);
  const start = addDays(dateStr, -d.getDay());
  return { start, end: addDays(start, 6) };
}

/** Full calendar month containing dateStr. */
export function monthRange(dateStr) {
  const d = parseDateStr(dateStr);
  return {
    start: toDateStr(new Date(d.getFullYear(), d.getMonth(), 1)),
    end: toDateStr(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
  };
}

/** "HH:MM" -> minutes since midnight */
export function hmToMinutes(hm) {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

const HE_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const HE_DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

export function hebrewMonthLabel(dateStr) {
  const d = parseDateStr(dateStr);
  return `${HE_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export function hebrewDayName(dateStr) {
  return HE_DAYS[parseDateStr(dateStr).getDay()];
}

/** 2026-12-14 -> 14/12/2026 */
export function displayDate(dateStr) {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}
