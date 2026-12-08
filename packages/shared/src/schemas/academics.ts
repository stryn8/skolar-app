// Phase 8: syllabus, grades, marks entry, notifications and push devices.
import { z } from 'zod';
import { GRADES } from '../grades';
import { SUBJECT_TYPES } from './attendance-summary';

// ---------------------------------------------------------------- syllabus

/** GET /subjects/:subjectId/syllabus (student enrolled in it, or teacher who teaches it). */
export const syllabusResponseSchema = z.object({
  subject: z.object({ subjectId: z.uuid(), code: z.string(), name: z.string(), type: z.enum(SUBJECT_TYPES) }),
  /** Theory: modules 1 to 5 with topics. Lab: one list of experiments. Seminar and project: milestones. */
  modules: z.array(
    z.object({
      module: z.number().int().positive(),
      items: z.array(z.object({ itemId: z.uuid(), topic: z.string(), isExperiment: z.boolean() })),
    }),
  ),
});
export type SyllabusResponse = z.infer<typeof syllabusResponseSchema>;

// ---------------------------------------------------------------- grades (student)

export const markPartSchema = z.object({ key: z.string(), label: z.string(), score: z.number(), max: z.number() });

export const subjectGradeSchema = z.object({
  subjectId: z.uuid(),
  code: z.string(),
  name: z.string(),
  type: z.enum(SUBJECT_TYPES),
  credits: z.number().positive(),
  grade: z.enum(GRADES),
  gradePoints: z.number().int().min(0).max(10),
  /** Out of 100; null when absent (Ab). */
  total: z.number().min(0).max(100).nullable(),
  parts: z.array(markPartSchema),
});
export type SubjectGrade = z.infer<typeof subjectGradeSchema>;

/** GET /grades. Only Released marks ever appear here (rule 7, test T10). */
export const gradesResponseSchema = z.object({
  semester: z.number().int().positive(),
  subjects: z.array(subjectGradeSchema),
  /** Subjects of this semester whose marks are not out yet (no hint of Draft or Submitted). */
  waiting: z.number().int().nonnegative(),
  /** SGPA over the released subjects of this semester; null when none is out. */
  sgpa: z.number().nullable(),
  /** All finished semesters plus this semester's released subjects. */
  cgpa: z.number().nullable(),
  percentage: z.number().nullable(),
  past: z.array(z.object({ semester: z.number().int().positive(), sgpa: z.number(), credits: z.number() })),
});
export type GradesResponse = z.infer<typeof gradesResponseSchema>;

// ---------------------------------------------------------------- marks entry (teacher)

/** Draft, then Submitted, then Released (rule 7). Students only ever see Released. */
export const MARKS_STATES = ['Draft', 'Submitted', 'Released'] as const;
export type MarksState = (typeof MARKS_STATES)[number];

export const markComponentsSchema = z.union([
  z.object({ absent: z.literal(true) }).strict(),
  z.record(z.string().max(20), z.number().min(0).max(100)),
]);

/** PUT /marks/:subjectId: raw marks, saved as Draft. Parts are checked against the subject type. */
export const marksBatchSchema = z.object({
  entries: z
    .array(z.object({ studentId: z.uuid(), components: markComponentsSchema }))
    .min(1)
    .max(300),
});
export type MarksBatch = z.infer<typeof marksBatchSchema>;

export const marksSavedSchema = z.object({ saved: z.number().int().nonnegative() });
export const marksSubmittedSchema = z.object({ submitted: z.number().int().nonnegative() });

/** GET /marks: the teacher's subjects with how far their marks have got. */
export const teacherMarksSubjectSchema = z.object({
  subjectId: z.uuid(),
  code: z.string(),
  name: z.string(),
  type: z.enum(SUBJECT_TYPES),
  /** Students in the teacher's classes for this subject. */
  students: z.number().int().nonnegative(),
  draft: z.number().int().nonnegative(),
  submitted: z.number().int().nonnegative(),
  released: z.number().int().nonnegative(),
});
export type TeacherMarksSubject = z.infer<typeof teacherMarksSubjectSchema>;
export const teacherMarksListSchema = z.object({ subjects: z.array(teacherMarksSubjectSchema) });
export type TeacherMarksList = z.infer<typeof teacherMarksListSchema>;

/** GET /marks/:subjectId: the marks sheet for the teacher's own classes. */
export const marksSheetSchema = z.object({
  subject: z.object({ subjectId: z.uuid(), code: z.string(), name: z.string(), type: z.enum(SUBJECT_TYPES), credits: z.number() }),
  parts: z.array(z.object({ key: z.string(), label: z.string(), max: z.number() })),
  students: z.array(
    z.object({
      studentId: z.uuid(),
      regNo: z.string(),
      name: z.string(),
      /** Null until the teacher saves marks for this student. */
      components: markComponentsSchema.nullable(),
      total: z.number().nullable(),
      grade: z.enum(GRADES).nullable(),
      state: z.enum(MARKS_STATES).nullable(),
    }),
  ),
});
export type MarksSheet = z.infer<typeof marksSheetSchema>;

// ---------------------------------------------------------------- notifications

export const NOTIFICATION_TYPES = ['ClassCancelled', 'ClassRescheduled', 'ExtraClass', 'RoomChange', 'LowAttendance', 'GradeReleased'] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const notificationSchema = z.object({
  notificationId: z.uuid(),
  type: z.enum(NOTIFICATION_TYPES),
  title: z.string(),
  body: z.string(),
  /** Ids for opening the right screen: sessionId or subjectId. */
  data: z.record(z.string(), z.string()).nullable(),
  createdAt: z.iso.datetime(),
  read: z.boolean(),
});
export type AppNotification = z.infer<typeof notificationSchema>;

/** GET /notifications: newest first. */
export const notificationsResponseSchema = z.object({ notifications: z.array(notificationSchema), unread: z.number().int().nonnegative() });
export type NotificationsResponse = z.infer<typeof notificationsResponseSchema>;

/** POST /notifications/read: the given ones, or all when ids is left out. */
export const markReadBodySchema = z.object({ ids: z.array(z.uuid()).max(200).optional() });
export const markReadResponseSchema = z.object({ unread: z.number().int().nonnegative() });

// ---------------------------------------------------------------- push devices

/** POST /devices: the phone's Expo push token. */
export const deviceBodySchema = z.object({
  expoPushToken: z.string().max(200).regex(/^Expo(nent)?PushToken\[[^\]]+\]$/, 'Not an Expo push token.'),
});
export type DeviceBody = z.infer<typeof deviceBodySchema>;
