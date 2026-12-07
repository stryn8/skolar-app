import { assertCount } from './math';

/**
 * Attendance rules, VSSUT B.Tech regulations 2024-25, Clause 7.
 * The rule is per subject. Duty, sports, NCC and NSS credit is not modelled.
 *
 * All zone and skip maths uses whole numbers, so 75.00% and 65.00% land exactly on the edge.
 */

export const SESSION_STATUSES = ['Scheduled', 'Held', 'Cancelled', 'Extra', 'Rescheduled'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const ATTENDANCE_MARKS = ['Present', 'Absent'] as const;
export type AttendanceMark = (typeof ATTENDANCE_MARKS)[number];

export const ZONES = ['green', 'amber', 'red'] as const;
export type Zone = (typeof ZONES)[number];

/** A = classes attended, T = classes counted (held + extra). */
export interface AttendanceCount {
  attended: number;
  total: number;
}

function check({ attended, total }: AttendanceCount): void {
  assertCount('attended', attended);
  assertCount('total', total);
  if (attended > total) {
    throw new RangeError(`attended (${attended}) cannot be more than total (${total})`);
  }
}

/** Only Held and Extra sessions count. Cancelled, Scheduled (not yet taken) and Rescheduled (moved away) do not. */
export function sessionCounts(status: SessionStatus): boolean {
  return status === 'Held' || status === 'Extra';
}

/** Count attendance from per-session records. A counted session with no mark yet is left out. */
export function tallySessions(
  sessions: ReadonlyArray<{ status: SessionStatus; mark: AttendanceMark | null }>,
): AttendanceCount {
  let attended = 0;
  let total = 0;
  for (const s of sessions) {
    if (!sessionCounts(s.status) || s.mark === null) continue;
    total += 1;
    if (s.mark === 'Present') attended += 1;
  }
  return { attended, total };
}

/** Percentage attended, unrounded. null when no classes are counted yet. */
export function attendancePercent(count: AttendanceCount): number | null {
  check(count);
  if (count.total === 0) return null;
  return (count.attended * 100) / count.total;
}

/** Green 75% and above, amber 65% to below 75%, red below 65%. null when no classes yet. */
export function attendanceZone(count: AttendanceCount): Zone | null {
  check(count);
  const { attended: a, total: t } = count;
  if (t === 0) return null;
  if (4 * a >= 3 * t) return 'green'; // a/t >= 3/4
  if (20 * a >= 13 * t) return 'amber'; // a/t >= 13/20
  return 'red';
}

export type SkipAdvice =
  | { kind: 'noClasses' }
  | { kind: 'canSkip'; classes: number }
  | { kind: 'mustAttend'; classes: number };

/**
 * Skip calculator.
 * If A/T >= 0.75: can skip x = floor((4A - 3T) / 3) classes in a row and stay at 75% or more.
 * Otherwise: must attend y = 3T - 4A classes in a row to reach 75%.
 */
export function skipAdvice(count: AttendanceCount): SkipAdvice {
  check(count);
  const { attended: a, total: t } = count;
  if (t === 0) return { kind: 'noClasses' };
  const margin = 4 * a - 3 * t;
  if (margin >= 0) return { kind: 'canSkip', classes: Math.floor(margin / 3) };
  return { kind: 'mustAttend', classes: -margin };
}

export const ELIGIBILITY = ['eligible', 'condonation', 'notEligible'] as const;
/**
 * What the zone means for the end-sem exam (Clause 7):
 * green eligible; amber only through the condonation committee; red cannot sit the exam.
 */
export type Eligibility = (typeof ELIGIBILITY)[number];

export function eligibility(zone: Zone | null): Eligibility | null {
  if (zone === null) return null;
  return zone === 'green' ? 'eligible' : zone === 'amber' ? 'condonation' : 'notEligible';
}
