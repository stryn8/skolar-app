// Student attendance (rule 3): the student comes from the verified token, never from the URL,
// so a student can only ever read their own records (test T6).
import { Router, type Request } from 'express';
import { attendanceSummarySchema, subjectDetailSchema, subjectIdParamsSchema } from '@skolar/shared';
import type { AttendanceStore } from '../attendance/store.js';
import { buildSubjectDetail, buildSummary } from '../attendance/summary.js';
import { HttpError } from '../lib/http-error.js';
import { authOf, authenticate, requireRole, type AuthDeps } from '../middleware/auth.js';

export interface AttendanceDeps {
  attendance: AttendanceStore;
}

/** After requireRole('student'): narrows the auth context to the student shape. */
function studentOf(req: Request) {
  const me = authOf(req);
  if (me.role !== 'student') throw new HttpError(403, 'forbidden', 'You do not have access to this.');
  return me;
}

export function attendanceRouter(deps: AuthDeps & AttendanceDeps): Router {
  const router = Router();
  const student = [authenticate(deps), requireRole('student')];

  router.get('/attendance/summary', ...student, async (req, res) => {
    const me = studentOf(req);
    const { subjects, sessions } = await deps.attendance.forStudent(me.studentId, me.semester);
    res.json(attendanceSummarySchema.parse(buildSummary(me.semester, subjects, sessions)));
  });

  router.get('/attendance/subjects/:subjectId', ...student, async (req, res) => {
    const me = studentOf(req);
    const { subjectId } = subjectIdParamsSchema.parse(req.params);
    const { subjects, sessions } = await deps.attendance.forStudent(me.studentId, me.semester, subjectId);
    const subject = subjects[0];
    // Not enrolled looks the same as no such subject.
    if (!subject) throw new HttpError(404, 'not_found', 'Subject not found.');
    res.json(subjectDetailSchema.parse(buildSubjectDetail(subject, sessions)));
  });

  return router;
}
