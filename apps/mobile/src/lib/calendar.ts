// Month calendar for a subject's classes: which days had a class, and how each went.
import type { SubjectSession } from '@skolar/shared';

/** What one date shows. */
export type DayMark = 'present' | 'absent' | 'mixed' | 'unmarked' | 'notCounted' | 'none';

export interface CalendarDay {
  iso: string;
  /** Day of the month, 1 to 31. */
  day: number;
  sessions: SubjectSession[];
  mark: DayMark;
  isToday: boolean;
}

/** Months counted from year 0 (year * 12 + month), so moving a month is +1 or -1. */
export type MonthIndex = number;

const pad = (n: number) => String(n).padStart(2, '0');

/** Today's calendar date on the phone, YYYY-MM-DD. */
export function todayIso(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function monthOfIso(iso: string): MonthIndex {
  const [y, m] = iso.split('-').map(Number);
  return (y ?? 1970) * 12 + (m ?? 1) - 1;
}

/** "November 2026". */
export function monthTitle(index: MonthIndex): string {
  const date = new Date(Date.UTC(Math.floor(index / 12), index % 12, 1));
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function dayMark(sessions: SubjectSession[]): DayMark {
  if (sessions.length === 0) return 'none';
  const marks = new Set(sessions.filter((s) => s.counted).map((s) => s.mark));
  if (marks.has('Present') && marks.has('Absent')) return 'mixed';
  if (marks.has('Absent')) return 'absent';
  if (marks.has('Present')) return 'present';
  // Held but not marked yet, or only cancelled / moved classes.
  return sessions.some((s) => s.status === 'Held' || s.status === 'Extra') ? 'unmarked' : 'notCounted';
}

/** The months the calendar can show: from the first class to this month (or the last class, if later). */
export function monthRange(sessions: SubjectSession[], today: string): { first: MonthIndex; last: MonthIndex } | null {
  if (sessions.length === 0) return null;
  const months = sessions.map((s) => monthOfIso(s.date));
  return { first: Math.min(...months), last: Math.max(monthOfIso(today), ...months) };
}

/** Weeks of the month, Monday first; null pads the days before the 1st and after the last. */
export function buildMonth(index: MonthIndex, sessions: SubjectSession[], today: string): (CalendarDay | null)[][] {
  const year = Math.floor(index / 12);
  const month = index % 12;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;

  const cells: (CalendarDay | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${year}-${pad(month + 1)}-${pad(day)}`;
    const daySessions = sessions.filter((s) => s.date === iso).sort((a, b) => a.period - b.period);
    cells.push({ iso, day, sessions: daySessions, mark: dayMark(daySessions), isToday: iso === today });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

/** Counted classes in the month and how many were attended. */
export function monthCount(index: MonthIndex, sessions: SubjectSession[]): { attended: number; total: number } {
  const counted = sessions.filter((s) => s.counted && monthOfIso(s.date) === index);
  return { attended: counted.filter((s) => s.mark === 'Present').length, total: counted.length };
}
