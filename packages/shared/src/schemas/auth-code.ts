import { z } from 'zod';

// Backup sign-in with an emailed code (POST /auth/code/request, POST /auth/code/verify).
// Students give their registration number, teachers their email on file.

export const regNoSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9]{4,20}$/, 'Enter your registration number');

export const emailInputSchema = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email'));

export const signInCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit code');

export const codeRequestSchema = z.union([
  z.strictObject({ regNo: regNoSchema }),
  z.strictObject({ email: emailInputSchema }),
]);
export type CodeRequest = z.infer<typeof codeRequestSchema>;

export const codeVerifySchema = z.union([
  z.strictObject({ regNo: regNoSchema, code: signInCodeSchema }),
  z.strictObject({ email: emailInputSchema, code: signInCodeSchema }),
]);
export type CodeVerify = z.infer<typeof codeVerifySchema>;

/** Same reply whether or not the reg no / email is on file (rule 8). */
export const codeRequestResponseSchema = z.object({
  message: z.string(),
  /** Masked; for numbers not on file this is a made-up but stable hint. */
  emailHint: z.string(),
});
export type CodeRequestResponse = z.infer<typeof codeRequestResponseSchema>;

/** Hand these to `supabase.auth.setSession` in the app. */
export const sessionResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  expires_at: z.number().int().optional(),
});
export type SessionResponse = z.infer<typeof sessionResponseSchema>;
