// Admin web dashboard. Token, then role (admin rows only, from admin data), on every route.
// The admin may see every record, so there is no per-row ownership check; emails stay masked.
import { Router, type Request } from 'express';
import {
  adminOverviewSchema,
  adminStudentsResponseSchema,
  adminSubjectsResponseSchema,
  adminTeachersResponseSchema,
  marksReleasedSchema,
  pendingMarksResponseSchema,
  subjectIdParamsSchema,
} from '@skolar/shared';
import { releaseMarks } from '../academics/service.js';
import type { AcademicStore } from '../academics/store.js';
import { adminOverview, adminStudents, adminSubjects, adminTeachers, pendingMarks } from '../admin/service.js';
import type { AdminStore } from '../admin/store.js';
import { HttpError } from '../lib/http-error.js';
import { authOf, authenticate, requireRole, type AuthDeps } from '../middleware/auth.js';

export interface AdminDeps {
  admin: AdminStore;
  academics: AcademicStore;
  now?: () => number;
}

function adminOf(req: Request) {
  const me = authOf(req);
  if (me.role !== 'admin') throw new HttpError(403, 'forbidden', 'You do not have access to this.');
  return me;
}

export function adminRouter(deps: AuthDeps & AdminDeps): Router {
  const router = Router();
  const admin = [authenticate(deps), requireRole('admin')];
  const now = () => new Date(deps.now?.() ?? Date.now());

  router.get('/admin/overview', ...admin, async (_req, res) => {
    res.json(adminOverviewSchema.parse(await adminOverview(deps.admin, now())));
  });

  router.get('/admin/marks/pending', ...admin, async (_req, res) => {
    res.json(pendingMarksResponseSchema.parse({ subjects: await pendingMarks(deps.admin) }));
  });

  router.post('/admin/marks/:subjectId/release', ...admin, async (req, res) => {
    const { subjectId } = subjectIdParamsSchema.parse(req.params);
    const result = await releaseMarks(deps.academics, subjectId, now(), adminOf(req).adminId);
    res.json(marksReleasedSchema.parse(result));
  });

  router.get('/admin/students', ...admin, async (_req, res) => {
    res.json(adminStudentsResponseSchema.parse(await adminStudents(deps.admin)));
  });

  router.get('/admin/teachers', ...admin, async (_req, res) => {
    res.json(adminTeachersResponseSchema.parse(await adminTeachers(deps.admin)));
  });

  router.get('/admin/subjects', ...admin, async (_req, res) => {
    res.json(adminSubjectsResponseSchema.parse(await adminSubjects(deps.admin)));
  });

  return router;
}
