/**
 * Period timings and working days. PLACEHOLDERS from docs/seed-data.md (open decision D1):
 * not VSSUT's real timings. Change them here when the real ones are known.
 */

export interface PeriodTime {
  period: number;
  /** "09:00", 24-hour, India time. */
  start: string;
  end: string;
}

export const PERIODS: readonly PeriodTime[] = [
  { period: 1, start: '09:00', end: '09:55' },
  { period: 2, start: '10:00', end: '10:55' },
  { period: 3, start: '11:00', end: '11:55' },
  { period: 4, start: '12:00', end: '12:55' },
  { period: 5, start: '14:00', end: '14:55' },
  { period: 6, start: '15:00', end: '15:55' },
  { period: 7, start: '16:00', end: '16:55' },
];

export const FIRST_PERIOD = 1;
export const LAST_PERIOD = PERIODS.length;

/** ISO weekdays with classes: 1 = Monday ... 5 = Friday. */
export const WORKING_DAYS = [1, 2, 3, 4, 5] as const;

/** Whether a class of `periods` starting at `period` fits in the day. */
export function fitsInDay(period: number, periods: number): boolean {
  return Number.isInteger(period) && Number.isInteger(periods) && period >= FIRST_PERIOD && periods >= 1 && period + periods - 1 <= LAST_PERIOD;
}

/** "09:00 to 09:55" for one period, "14:00 to 16:55" for a three-period lab. */
export function periodTimes(period: number, periods = 1): string | null {
  const first = PERIODS.find((p) => p.period === period);
  const last = PERIODS.find((p) => p.period === period + periods - 1);
  return first && last ? `${first.start} to ${last.end}` : null;
}

/** ISO weekday (1 = Monday ... 7 = Sunday) of a YYYY-MM-DD date. */
export function isoWeekday(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  const day = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)).getUTCDay();
  return day === 0 ? 7 : day;
}

const IST_OFFSET_MS = 330 * 60_000;

/** Today's date in India, YYYY-MM-DD. The API uses this for "today", whatever the server's zone. */
export function todayInIndia(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** YYYY-MM-DD plus a number of days. */
export function addDaysIso(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days)).toISOString().slice(0, 10);
}
