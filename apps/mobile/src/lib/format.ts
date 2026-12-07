import type { SubjectAttendance } from '@skolar/shared';

/** "86.67%", or "–" before the first class. Rings and figures always show 2 decimals. */
export function formatPercent(percent: number | null): string {
  return percent === null ? '–' : `${percent.toFixed(2)}%`;
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 'es'}`;
}

/** "Mon, 7 Dec" from YYYY-MM-DD (read as a calendar date, not a time). */
export function formatDay(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
  const weekday = date.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
  const month = date.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' });
  return `${weekday}, ${date.getUTCDate()} ${month}`;
}

/** What the zone means for the end-sem exam (Clause 7). Null when nothing needs saying. */
export function eligibilityNote(subject: Pick<SubjectAttendance, 'eligibility'>): string | null {
  switch (subject.eligibility) {
    case 'condonation':
      return 'Below 75%: needs condonation to sit the end-sem exam.';
    case 'notEligible':
      return 'Below 65%. Not eligible for the end-sem exam.';
    default:
      return null;
  }
}
