// Phase 8 routes: syllabus, grades, marks entry, notifications and push devices.
// Every route: token, then role (here), then ownership (in the service).
import { Router, type Request } from 'express';
import {
  deviceBodySchema,
  gradesResponseSchema,
  markReadBodySchema,
  markReadResponseSchema,
  marksBatchSchema,
  marksSavedSchema,
  marksSheetSchema,
  marksSubmittedSchema,
  notificationsResponseSchema,
  subjectIdParamsSchema,
  syllabusResponseSchema,
  teacherMarksListSchema,
} from '@skolar/shared';
import type { AcademicStore, Recipient } from '../academics/store.js';
import { gradesFor, markRead, marksSheet, notificationsFor, saveMarks, submitMarks, syllabusFor, teacherMarksList, type Viewer } from '../academics/service.js';
import type { AuthContext } from '../auth/identity.js';
import { HttpError } from '../lib/http-error.js';
import { authOf, authenticate, requireRole, type AuthDeps } from '../middleware/auth.js';

export interface AcademicDeps {
  academics: AcademicStore;
  now?: () => number;
}

const forbidden = () => new HttpError(403, 'forbidden', 'You do not have access to this.');

function viewerOf(me: AuthContext): Viewer {
  if (me.role === 'student') return { role: 'student', studentId: me.studentId, semester: me.semester };
  if (me.role === 'teacher') return { role: 'teacher', teacherId: me.teacherId };
  throw forbidden();
}

function recipientOf(me: AuthContext): Recipient {
  if (me.role === 'student') return { studentId: me.studentId };
  if (me.role === 'teacher') return { teacherId: me.teacherId };
  throw forbidden();
}

function teacherOf(req: Request) {
  const me = authOf(req);
  if (me.role !== 'teacher') throw new HttpError(403, 'forbidden', 'You do not have access to this.');
  return me;
}

function studentOf(req: Request) {
  const me = authOf(req);
  if (me.role !== 'student') throw new HttpError(403, 'forbidden', 'You do not have access to this.');
  return me;
}

export function academicsRouter(deps: AuthDeps & AcademicDeps): Router {
  const router = Router();
  const signedIn = [authenticate(deps), requireRole('student', 'teacher')];
  const teacher = [authenticate(deps), requireRole('teacher')];
  const student = [authenticate(deps), requireRole('student')];
  const now = () => new Date(deps.now?.() ?? Date.now());

  router.get('/subjects/:subjectId/syllabus', ...signedIn, async (req, res) => {
    const { subjectId } = subjectIdParamsSchema.parse(req.params);
    res.json(syllabusResponseSchema.parse(await syllabusFor(deps.academics, viewerOf(authOf(req)), subjectId)));
  });

  router.get('/grades', ...student, async (req, res) => {
    const me = studentOf(req);
    res.json(gradesResponseSchema.parse(await gradesFor(deps.academics, me.studentId, me.semester)));
  });

  router.get('/marks', ...teacher, async (req, res) => {
    res.json(teacherMarksListSchema.parse(await teacherMarksList(deps.academics, teacherOf(req).teacherId)));
  });

  router.get('/marks/:subjectId', ...teacher, async (req, res) => {
    const { subjectId } = subjectIdParamsSchema.parse(req.params);
    res.json(marksSheetSchema.parse(await marksSheet(deps.academics, teacherOf(req).teacherId, subjectId)));
  });

  router.put('/marks/:subjectId', ...teacher, async (req, res) => {
    const { subjectId } = subjectIdParamsSchema.parse(req.params);
    const batch = marksBatchSchema.parse(req.body);
    res.json(marksSavedSchema.parse(await saveMarks(deps.academics, teacherOf(req).teacherId, subjectId, batch)));
  });

  router.post('/marks/:subjectId/submit', ...teacher, async (req, res) => {
    const { subjectId } = subjectIdParamsSchema.parse(req.params);
    res.json(marksSubmittedSchema.parse(await submitMarks(deps.academics, teacherOf(req).teacherId, subjectId, now())));
  });

  router.get('/notifications', ...signedIn, async (req, res) => {
    res.json(notificationsResponseSchema.parse(await notificationsFor(deps.academics, recipientOf(authOf(req)))));
  });

  router.post('/notifications/read', ...signedIn, async (req, res) => {
    const { ids } = markReadBodySchema.parse(req.body ?? {});
    res.json(markReadResponseSchema.parse(await markRead(deps.academics, recipientOf(authOf(req)), ids, now())));
  });

  router.post('/devices', ...signedIn, async (req, res) => {
    const { expoPushToken } = deviceBodySchema.parse(req.body);
    await deps.academics.saveDevice(recipientOf(authOf(req)), expoPushToken);
    res.status(204).end();
  });

  return router;
}
