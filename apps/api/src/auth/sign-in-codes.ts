// Backup sign-in: Supabase emails a 6-digit code (through Resend SMTP) and verifies it.
import { createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { maskEmail, type SessionResponse } from '@skolar/shared';
import { HttpError } from '../lib/http-error.js';
import { requireEnv } from '../load-env.js';

export interface CodeService {
  /** Ask Supabase to email a code. Never tells the caller whether it worked (neutral reply). */
  sendCode(email: string): Promise<void>;
  /** The session for a right code, null for a wrong or expired one. */
  verifyCode(email: string, code: string): Promise<SessionResponse | null>;
}

/** Where the code goes: the email on file for a reg no (students), or a teacher or admin email. */
export interface SignInDirectory {
  emailForRegNo(regNo: string): Promise<string | null>;
  /** The email if a teacher or admin has it on file. */
  staffEmail(email: string): Promise<string | null>;
}

export function supabaseCodeService(): CodeService {
  const url = requireEnv('SUPABASE_URL');
  const key = requireEnv('SUPABASE_PUBLISHABLE_KEY');
  // A fresh client per call: no session is ever kept in this process.
  const client = () =>
    createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });

  return {
    async sendCode(email) {
      // shouldCreateUser: first-time users get an account; the Before User Created hook
      // still refuses any email that is not in admin data.
      const { error } = await client().auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
      if (error) console.error(`Sign-in code not sent (${error.status ?? '?'} ${error.code ?? error.name})`);
    },

    async verifyCode(email, code) {
      const { data, error } = await client().auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) {
        if (error.status !== undefined && error.status >= 400 && error.status < 500) return null;
        console.error(`Code check failed (${error.status ?? '?'} ${error.code ?? error.name})`);
        throw new HttpError(503, 'auth_unavailable', 'Sign-in is unavailable. Try again in a minute.');
      }
      const session = data.session;
      if (!session) return null;
      return { access_token: session.access_token, refresh_token: session.refresh_token, expires_at: session.expires_at };
    },
  };
}

/**
 * Hint shown when nothing is on file: looks like a masked Gmail address and is the same
 * every time for the same input, so asking twice does not reveal that it is made up.
 */
export function madeUpHint(secret: string, key: string): string {
  const digest = createHmac('sha256', secret).update(key).digest();
  const letter = (byte: number | undefined) => String.fromCharCode(97 + ((byte ?? 0) % 26));
  return `${letter(digest[0])}${letter(digest[1])}*****@gmail.com`;
}

export function emailHint(email: string | null, secret: string, key: string): string {
  return email ? maskEmail(email) : madeUpHint(secret, key);
}
