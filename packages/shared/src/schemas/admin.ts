// Admin web dashboard: overview, marks approval and read-only lists of admin data.
import { z } from 'zod';
import { GRADES } from '../grades';
import { SESSION_STATUSES, ZONES } from '../attendance';
import { SUBJECT_TYPES } from './attendance-summary';

const subjectRef = z.object({
  subjectId: z.uuid(),
  code: z.string(),
  name: z.string(),
  type: z.enum(SUBJECT_TYPES),
});

// ---------------------------------------------------------------- overview

/** One subject's attendance across all its students, counted per session (rule 1). */
export const subjectAttendanceRowSchema = subjectRef.extend({
  students: z.number().int().nonnegative(),
  /** Students with at least one counted class. */
  counted: z.number().int().nonnegative(),
  /** Present over held plus extra, all students together; null before any class is counted. */
  percent: z.number().nullable(),
  amber: z.number().int().nonnegative(),
  red: z.number().int().nonnegative(),
});
export type SubjectAttendanceRow = z.infer<typeof subjectAttendanceRowSchema>;

export const classChangeSchema = z.object({
  sessionId: z.uuid(),
  subject: z.string(),
  section: z.string(),
  teacher: z.string(),
  status: z.enum(SESSION_STATUSES),
  /** YYYY-MM-DD */
  date: z.string(),
  period: z.number().int().positive(),
  periods: z.number().int().positive(),
  room: z.string(),
  changedAt: z.iso.datetime(),
});
export type ClassChange = z.infer<typeof classChangeSchema>;

/** GET /admin/overview */
export const adminOverviewSchema = z.object({
  /** YYYY-MM-DD, India time. */
  today: z.string(),
  counts: z.object({
    students: z.number().int().nonnegative(),
    teachers: z.number().int().nonnegative(),
    subjects: z.number().int().nonnegative(),
    sections: z.number().int().nonnegative(),
  }),
  /** Today's classes by status. */
  classesToday: z.record(z.enum(SESSION_STATUSES), z.number().int().nonnegative()),
  /** Students below 75% in at least one subject, split by their lowest zone. */
  studentsAtRisk: z.object({ amber: z.number().int().nonnegative(), red: z.number().int().nonnegative() }),
  pendingMarks: z.number().int().nonnegative(),
  attendance: z.array(subjectAttendanceRowSchema),
  recentChanges: z.array(classChangeSchema),
});
export type AdminOverview = z.infer<typeof adminOverviewSchema>;

// ---------------------------------------------------------------- marks approval

/** One subject whose teacher has sent marks for release. */
export const pendingMarksSchema = subjectRef.extend({
  teachers: z.array(z.string()),
  submitted: z.number().int().positive(),
  enrolled: z.number().int().nonnegative(),
  /** Still in Draft (not sent by the teacher yet). */
  draft: z.number().int().nonnegative(),
  submittedAt: z.iso.datetime(),
  /** How many students got each grade. */
  grades: z.partialRecord(z.enum(GRADES), z.number().int().positive()),
  /** Average total out of 100 (absent students left out); null if all absent. */
  average: z.number().nullable(),
});
export type PendingMarks = z.infer<typeof pendingMarksSchema>;

export const pendingMarksResponseSchema = z.object({ subjects: z.array(pendingMarksSchema) });
export type PendingMarksResponse = z.infer<typeof pendingMarksResponseSchema>;

/** POST /admin/marks/:subjectId/release */
export const marksReleasedSchema = z.object({ released: z.number().int().nonnegative() });
export type MarksReleased = z.infer<typeof marksReleasedSchema>;

// ---------------------------------------------------------------- lists

export const adminStudentSchema = z.object({
  studentId: z.uuid(),
  regNo: z.string(),
  name: z.string(),
  branch: z.string(),
  semester: z.number().int(),
  /** Masked (rule 8). */
  emailHint: z.string(),
  overall: z.number().nullable(),
  /** Lowest zone across the student's subjects. */
  lowestZone: z.enum(ZONES).nullable(),
});
export const adminStudentsResponseSchema = z.object({ students: z.array(adminStudentSchema) });
export type AdminStudent = z.infer<typeof adminStudentSchema>;
export type AdminStudentsResponse = z.infer<typeof adminStudentsResponseSchema>;

export const adminTeacherSchema = z.object({
  teacherId: z.uuid(),
  name: z.string(),
  department: z.string(),
  emailHint: z.string(),
  subjects: z.array(z.string()),
  weeklyClasses: z.number().int().nonnegative(),
});
export const adminTeachersResponseSchema = z.object({ teachers: z.array(adminTeacherSchema) });
export type AdminTeacher = z.infer<typeof adminTeacherSchema>;
export type AdminTeachersResponse = z.infer<typeof adminTeachersResponseSchema>;

export const adminSubjectSchema = subjectRef.extend({
  credits: z.number().positive(),
  sections: z.array(z.string()),
  teachers: z.array(z.string()),
  students: z.number().int().nonnegative(),
  syllabusItems: z.number().int().nonnegative(),
});
export const adminSubjectsResponseSchema = z.object({ subjects: z.array(adminSubjectSchema) });
export type AdminSubject = z.infer<typeof adminSubjectSchema>;
export type AdminSubjectsResponse = z.infer<typeof adminSubjectsResponseSchema>;
