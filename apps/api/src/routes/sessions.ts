// Classes, timetable, class changes and the attendance sheet (phase 7).
// Every route: token, then role (here), then ownership (in the service).
import { Router, type Request } from 'express';
import {
  attendanceBatchSchema,
  attendanceSavedSchema,
  extraClassBodySchema,
  labRecordBatchSchema,
  labRecordsSavedSchema,
  rescheduleBodySchema,
  roomBodySchema,
  sessionChangeResponseSchema,
  sessionIdParamsSchema,
  sessionStudentsResponseSchema,
  sessionsQuerySchema,
  sessionsResponseSchema,
  timetableResponseSchema,
  todayInIndia,
} from '@skolar/shared';
import { HttpError } from '../lib/http-error.js';
import { authOf, authenticate, requireRole, type AuthDeps } from '../middleware/auth.js';
import {
  addExtraClass,
  cancelSession,
  changeRoom,
  rescheduleSession,
  saveAttendance,
  saveLabRecords,
  sessionStudents,
  studentSessionsOn,
  teacherSessionsOn,
  timetable,
} from '../teaching/service.js';
import type { TeachingStore } from '../teaching/store.js';

export interface TeachingDeps {
  teaching: TeachingStore;
  /** Clock in ms (shared with the code routes), so tests can fix "today". */
  now?: () => number;
}

function teacherOf(req: Request) {
  const me = authOf(req);
  if (me.role !== 'teacher') throw new HttpError(403, 'forbidden', 'You do not have access to this.');
  return me;
}

export function sessionsRouter(deps: AuthDeps & TeachingDeps): Router {
  const router = Router();
  const signedIn = authenticate(deps);
  const teacher = [signedIn, requireRole('teacher')];
  const today = () => todayInIndia(new Date(deps.now?.() ?? Date.now()));

  const listOn = (date: string) =>
    async (req: Request) => {
      const me = authOf(req);
      if (me.role === 'admin') throw new HttpError(403, 'forbidden', 'You do not have access to this.');
      const sessions =
        me.role === 'teacher'
          ? await teacherSessionsOn(deps.teaching, me.teacherId, date)
          : await studentSessionsOn(deps.teaching, me.studentId, me.semester, date);
      return sessionsResponseSchema.parse({ date, today: today(), sessions });
    };

  router.get('/sessions/today', signedIn, requireRole('teacher', 'student'), async (req, res) => {
    res.json(await listOn(today())(req));
  });

  router.get('/sessions', signedIn, requireRole('teacher', 'student'), async (req, res) => {
    const { date } = sessionsQuerySchema.parse(req.query);
    res.json(await listOn(date ?? today())(req));
  });

  router.get('/timetable', ...teacher, async (req, res) => {
    res.json(timetableResponseSchema.parse(await timetable(deps.teaching, teacherOf(req).teacherId)));
  });

  router.post('/sessions/extra', ...teacher, async (req, res) => {
    const body = extraClassBodySchema.parse(req.body);
    const session = await addExtraClass(deps.teaching, teacherOf(req).teacherId, body, today());
    res.status(201).json(sessionChangeResponseSchema.parse({ session }));
  });

  router.post('/sessions/:sessionId/cancel', ...teacher, async (req, res) => {
    const { sessionId } = sessionIdParamsSchema.parse(req.params);
    const session = await cancelSession(deps.teaching, teacherOf(req).teacherId, sessionId);
    res.json(sessionChangeResponseSchema.parse({ session }));
  });

  router.post('/sessions/:sessionId/reschedule', ...teacher, async (req, res) => {
    const { sessionId } = sessionIdParamsSchema.parse(req.params);
    const body = rescheduleBodySchema.parse(req.body);
    const session = await rescheduleSession(deps.teaching, teacherOf(req).teacherId, sessionId, body, today());
    res.json(sessionChangeResponseSchema.parse({ session }));
  });

  router.patch('/sessions/:sessionId/room', ...teacher, async (req, res) => {
    const { sessionId } = sessionIdParamsSchema.parse(req.params);
    const { room } = roomBodySchema.parse(req.body);
    const session = await changeRoom(deps.teaching, teacherOf(req).teacherId, sessionId, room, today());
    res.json(sessionChangeResponseSchema.parse({ session }));
  });

  router.get('/sessions/:sessionId/students', ...teacher, async (req, res) => {
    const { sessionId } = sessionIdParamsSchema.parse(req.params);
    res.json(sessionStudentsResponseSchema.parse(await sessionStudents(deps.teaching, teacherOf(req).teacherId, sessionId)));
  });

  router.put('/sessions/:sessionId/attendance', ...teacher, async (req, res) => {
    const { sessionId } = sessionIdParamsSchema.parse(req.params);
    const batch = attendanceBatchSchema.parse(req.body);
    res.json(attendanceSavedSchema.parse(await saveAttendance(deps.teaching, teacherOf(req).teacherId, sessionId, batch, today())));
  });

  router.put('/sessions/:sessionId/lab-records', ...teacher, async (req, res) => {
    const { sessionId } = sessionIdParamsSchema.parse(req.params);
    const batch = labRecordBatchSchema.parse(req.body);
    res.json(labRecordsSavedSchema.parse(await saveLabRecords(deps.teaching, teacherOf(req).teacherId, sessionId, batch)));
  });

  return router;
}
