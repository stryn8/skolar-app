// GET /attendance/summary and GET /attendance/subjects/:subjectId (student only).
import { z } from 'zod';
import { ATTENDANCE_MARKS, ELIGIBILITY, SESSION_STATUSES, ZONES } from '../attendance';

export const SUBJECT_TYPES = ['theory', 'lab', 'project', 'seminar'] as const;
export type SubjectType = (typeof SUBJECT_TYPES)[number];

const count = z.number().int().nonnegative();

/** A of T, the percentage rounded to 2 decimals (null when T = 0) and the zone. */
export const attendanceFigureSchema = z.object({
  attended: count,
  total: count,
  percent: z.number().min(0).max(100).nullable(),
  zone: z.enum(ZONES).nullable(),
});
export type AttendanceFigure = z.infer<typeof attendanceFigureSchema>;

export const skipAdviceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('noClasses') }),
  z.object({ kind: z.literal('canSkip'), classes: count }),
  z.object({ kind: z.literal('mustAttend'), classes: count }),
]);

export const subjectAttendanceSchema = attendanceFigureSchema.extend({
  subjectId: z.uuid(),
  code: z.string(),
  name: z.string(),
  type: z.enum(SUBJECT_TYPES),
  credits: z.number().nonnegative(),
  skip: skipAdviceSchema,
  eligibility: z.enum(ELIGIBILITY).nullable(),
});
export type SubjectAttendance = z.infer<typeof subjectAttendanceSchema>;

export const attendanceSummarySchema = z.object({
  semester: z.number().int().positive(),
  /** All subjects added together. Information only: eligibility is per subject (Clause 7). */
  overall: attendanceFigureSchema,
  subjects: z.array(subjectAttendanceSchema),
});
export type AttendanceSummary = z.infer<typeof attendanceSummarySchema>;

export const subjectSessionSchema = z.object({
  sessionId: z.uuid(),
  /** Calendar date, YYYY-MM-DD. */
  date: z.iso.date(),
  period: z.number().int().positive(),
  periods: z.number().int().positive(),
  room: z.string(),
  status: z.enum(SESSION_STATUSES),
  /** Null when the class does not count (cancelled, moved) or is not marked yet. */
  mark: z.enum(ATTENDANCE_MARKS).nullable(),
  /** Whether this session is part of the A/T total. */
  counted: z.boolean(),
  /** Lab subjects only, from the second lab session on: was the lab record submitted. */
  labRecord: z.boolean().nullable(),
});
export type SubjectSession = z.infer<typeof subjectSessionSchema>;

export const subjectDetailSchema = z.object({
  subject: subjectAttendanceSchema,
  /** Newest first. Scheduled (future) classes are left out. */
  sessions: z.array(subjectSessionSchema),
});
export type SubjectDetail = z.infer<typeof subjectDetailSchema>;

export const subjectIdParamsSchema = z.object({ subjectId: z.uuid() });
