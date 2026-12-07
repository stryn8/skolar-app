import { Router } from 'express';
import { maskEmail, meResponseSchema, type MeResponse } from '@skolar/shared';
import { authOf, authenticate, type AuthDeps } from '../middleware/auth.js';

/** GET /me: profile and role of the signed-in user; links the Supabase user on first call. */
export function meRouter(deps: AuthDeps): Router {
  const router = Router();
  router.get('/me', authenticate(deps), (req, res) => {
    const me = authOf(req);
    const body: MeResponse =
      me.role === 'student'
        ? {
            role: 'student',
            name: me.name,
            emailHint: maskEmail(me.email),
            student: { regNo: me.regNo, branch: me.branch, semester: me.semester },
          }
        : { role: 'teacher', name: me.name, emailHint: maskEmail(me.email), teacher: { department: me.department } };
    res.json(meResponseSchema.parse(body));
  });
  return router;
}
