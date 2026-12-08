import { z } from 'zod';
import { ATTENDANCE_MARKS, SESSION_STATUSES, ZONES } from '../attendance';
import { GRADES } from '../grades';

export const sessionStatusSchema = z.enum(SESSION_STATUSES);
export const attendanceMarkSchema = z.enum(ATTENDANCE_MARKS);
export const zoneSchema = z.enum(ZONES);
export const gradeSchema = z.enum(GRADES);

/** Shape every API error uses: { error: { code, message } } */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

export * from './me';
export * from './auth-code';
export * from './attendance-summary';
export * from './sessions';
export * from './academics';
export * from './admin';
