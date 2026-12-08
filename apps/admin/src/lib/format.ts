import type { SessionStatus, SubjectType, Zone } from '@skolar/shared';

const UTC_DAY = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
};

/** "Tuesday, 8 December" from YYYY-MM-DD. */
export const longDay = (iso: string) =>
  UTC_DAY(iso).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/** "Tue, 8 Dec" from YYYY-MM-DD. */
export const shortDay = (iso: string) =>
  UTC_DAY(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** "5 Dec, 11:30 am" in India time from an ISO timestamp. */
export const dayTime = (iso: string) =>
  new Date(iso)
    .toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' })
    .replace(/\b(AM|PM)\b/, (m) => m.toLowerCase());

export const periodLabel = (period: number, periods: number) => (periods > 1 ? `periods ${period} to ${period + periods - 1}` : `period ${period}`);

export const pct = (n: number | null) => (n === null ? '–' : `${n.toFixed(2)}%`);

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : /(s|x|ch|sh)$/.test(word) ? 'es' : 's'}`;

export const TYPE_WORDS: Record<SubjectType, string> = { theory: 'Theory', lab: 'Lab', seminar: 'Seminar', project: 'Project' };

export const ZONE_WORDS: Record<Zone, string> = {
  green: '75% and above',
  amber: 'Below 75%: condonation',
  red: 'Below 65%: not eligible',
};

/** How a changed class reads in the dashboard. */
export const CHANGE_WORDS: Partial<Record<SessionStatus, string>> = {
  Cancelled: 'Cancelled',
  Rescheduled: 'Moved',
  Extra: 'Extra class',
};
