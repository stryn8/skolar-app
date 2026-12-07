import { z } from 'zod';

export const ROLES = ['student', 'teacher'] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

/** GET /me: who the signed-in user is. Role comes from admin data, never from the user. */
export const meResponseSchema = z.discriminatedUnion('role', [
  z.object({
    role: z.literal('student'),
    name: z.string(),
    /** Masked, never the full address (rule 8). */
    emailHint: z.string(),
    student: z.object({
      regNo: z.string(),
      branch: z.string(),
      semester: z.number().int(),
    }),
  }),
  z.object({
    role: z.literal('teacher'),
    name: z.string(),
    emailHint: z.string(),
    teacher: z.object({
      department: z.string(),
    }),
  }),
]);
export type MeResponse = z.infer<typeof meResponseSchema>;
