import express from 'express';
import { errorHandler, notFound } from './middleware/errors.js';
import type { AuthDeps } from './middleware/auth.js';
import { meRouter } from './routes/me.js';
import { attendanceRouter, type AttendanceDeps } from './routes/attendance.js';
import { authCodeRouter, type CodeRouteDeps } from './routes/auth-code.js';
import { sessionsRouter, type TeachingDeps } from './routes/sessions.js';
import { academicsRouter, type AcademicDeps } from './routes/academics.js';
import { adminRouter, type AdminDeps } from './routes/admin.js';

/** Everything the routes need from outside; tests pass fakes, server.ts the real ones. */
export type AppDeps = AuthDeps & CodeRouteDeps & AttendanceDeps & TeachingDeps & AcademicDeps & AdminDeps;

export function createApp(deps: AppDeps) {
  const app = express();
  app.disable('x-powered-by');
  // Render puts one proxy in front of the app; req.ip is then the phone's address (rate limits).
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use(authCodeRouter(deps));
  app.use(meRouter(deps));
  app.use(attendanceRouter(deps));
  app.use(sessionsRouter(deps));
  app.use(academicsRouter(deps));
  app.use(adminRouter(deps));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
