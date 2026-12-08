// Classes on a date, the timetable, class changes and the attendance sheet (phase 7).
import { z } from 'zod';
import { ATTENDANCE_MARKS, SESSION_STATUSES, ZONES } from '../attendance';
import { LAST_PERIOD } from '../timetable';
import { SUBJECT_TYPES } from './attendance-summary';

/** A calendar date, YYYY-MM-DD, that really exists. */
export const isoDateSchema = z.iso.date();

const period = z.number().int().min(1).max(LAST_PERIOD);
const room = z.string().trim().min(1).max(40);
const count = z.number().int().nonnegative();

export const subjectRefSchema = z.object({
  subjectId: z.uuid(),
  code: z.string(),
  name: z.string(),
  type: z.enum(SUBJECT_TYPES),
});

export const sectionRefSchema = z.object({
  sectionId: z.uuid(),
  name: z.string(),
});

const whenSchema = z.object({ date: isoDateSchema, period });

/** One class on one date, as the teacher (or a student) sees it. */
export const classSessionSchema = z.object({
  sessionId: z.uuid(),
  date: isoDateSchema,
  period,
  periods: z.number().int().positive(),
  room: z.string(),
  status: z.enum(SESSION_STATUSES),
  subject: subjectRefSchema,
  section: sectionRefSchema,
  /** Set on the new class a reschedule created. */
  movedFrom: whenSchema.nullable(),
  /** Set on the class that was moved away (status Rescheduled). */
  movedTo: whenSchema.nullable(),
  /** Teacher only: how many are marked present, out of the students marked. Null before marking. */
  attendance: z.object({ present: count, marked: count }).nullable(),
});
export type ClassSession = z.infer<typeof classSessionSchema>;

export const sessionsQuerySchema = z.object({ date: isoDateSchema.optional() });

export const sessionsResponseSchema = z.object({
  date: isoDateSchema,
  /** India date on the server, so the app knows which day is "today". */
  today: isoDateSchema,
  sessions: z.array(classSessionSchema),
});
export type SessionsResponse = z.infer<typeof sessionsResponseSchema>;

export const sessionIdParamsSchema = z.object({ sessionId: z.uuid() });

// ---------- timetable ----------

export const timetableSlotSchema = z.object({
  slotId: z.uuid(),
  weekday: z.number().int().min(1).max(7),
  period,
  periods: z.number().int().positive(),
  room: z.string(),
  subject: subjectRefSchema,
  section: sectionRefSchema,
  teacher: z.object({ teacherId: z.uuid(), name: z.string() }),
  /** The signed-in teacher's own slot. */
  mine: z.boolean(),
});
export type TimetableSlot = z.infer<typeof timetableSlotSchema>;

/** A subject and section the teacher teaches; what an extra class can be for. */
export const teachingClassSchema = z.object({
  subject: subjectRefSchema,
  section: sectionRefSchema,
  periods: z.number().int().positive(),
  room: z.string(),
});
export type TeachingClass = z.infer<typeof teachingClassSchema>;

export const timetableResponseSchema = z.object({
  slots: z.array(timetableSlotSchema),
  rooms: z.array(z.string()),
  myClasses: z.array(teachingClassSchema),
});
export type TimetableResponse = z.infer<typeof timetableResponseSchema>;

// ---------- class changes (no approval; clashes are allowed) ----------

export const rescheduleBodySchema = z.object({ date: isoDateSchema, period, room });
export type RescheduleBody = z.infer<typeof rescheduleBodySchema>;

export const extraClassBodySchema = z.object({
  subjectId: z.uuid(),
  sectionId: z.uuid(),
  date: isoDateSchema,
  period,
  room,
});
export type ExtraClassBody = z.infer<typeof extraClassBodySchema>;

export const roomBodySchema = z.object({ room });
export type RoomBody = z.infer<typeof roomBodySchema>;

/** Cancel, reschedule, extra class and room change all answer with the class (the new one after a reschedule). */
export const sessionChangeResponseSchema = z.object({ session: classSessionSchema });

// ---------- attendance sheet ----------

/** What a single tap on a student shows. */
export const peekSchema = z.object({
  attended: count,
  total: count,
  percent: z.number().min(0).max(100).nullable(),
  zone: z.enum(ZONES).nullable(),
  /** Up to five counted classes, oldest first. */
  lastFive: z.array(z.enum(ATTENDANCE_MARKS)).max(5),
});
export type Peek = z.infer<typeof peekSchema>;

export const sheetStudentSchema = z.object({
  studentId: z.uuid(),
  regNo: z.string(),
  name: z.string(),
  /** Signed photo URL; null until photos are stored (the app shows a placeholder). */
  photoUrl: z.url().nullable(),
  mark: z.enum(ATTENDANCE_MARKS).nullable(),
  /** Null when lab records do not apply or nothing is saved yet. */
  labSubmitted: z.boolean().nullable(),
  peek: peekSchema,
});
export type SheetStudent = z.infer<typeof sheetStudentSchema>;

export const sessionStudentsResponseSchema = z.object({
  session: classSessionSchema,
  /** Lab records apply: a lab subject, a held class, and not the batch's first lab. */
  labRecordsOpen: z.boolean(),
  /** Why lab records are closed, in plain words, when they are. */
  labRecordsNote: z.string().nullable(),
  students: z.array(sheetStudentSchema),
});
export type SessionStudentsResponse = z.infer<typeof sessionStudentsResponseSchema>;

const idempotencyKey = z.uuid();

export const attendanceBatchSchema = z.object({
  idempotencyKey,
  marks: z
    .array(z.object({ studentId: z.uuid(), mark: z.enum(ATTENDANCE_MARKS) }))
    .min(1)
    .max(300)
    .refine((m) => new Set(m.map((x) => x.studentId)).size === m.length, 'Each student once'),
});
export type AttendanceBatch = z.infer<typeof attendanceBatchSchema>;

export const attendanceSavedSchema = z.object({
  sessionId: z.uuid(),
  status: z.enum(SESSION_STATUSES),
  present: count,
  marked: count,
});
export type AttendanceSaved = z.infer<typeof attendanceSavedSchema>;

export const labRecordBatchSchema = z.object({
  idempotencyKey,
  records: z
    .array(z.object({ studentId: z.uuid(), submitted: z.boolean() }))
    .min(1)
    .max(300)
    .refine((r) => new Set(r.map((x) => x.studentId)).size === r.length, 'Each student once'),
});
export type LabRecordBatch = z.infer<typeof labRecordBatchSchema>;

export const labRecordsSavedSchema = z.object({
  sessionId: z.uuid(),
  submitted: count,
  recorded: count,
});
export type LabRecordsSaved = z.infer<typeof labRecordsSavedSchema>;
