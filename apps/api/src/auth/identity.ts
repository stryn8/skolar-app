// Maps a verified Supabase user to a Student, Teacher or Admin row from admin data
// (CLAUDE.md rule 3: roles come from admin data, never from the user).
import { HttpError } from '../lib/http-error.js';
import type { VerifiedUser } from './token.js';

export type Identity =
  | {
      role: 'student';
      studentId: string;
      authUserId: string | null;
      email: string;
      name: string;
      regNo: string;
      branch: string;
      semester: number;
    }
  | {
      role: 'teacher';
      teacherId: string;
      authUserId: string | null;
      email: string;
      name: string;
      department: string;
    }
  | {
      role: 'admin';
      adminId: string;
      authUserId: string | null;
      email: string;
      name: string;
    };

/** Row id of the identity, whichever table it lives in. */
export function rowIdOf(identity: Identity): string {
  return identity.role === 'student' ? identity.studentId : identity.role === 'teacher' ? identity.teacherId : identity.adminId;
}

/** What the API puts on `req.auth` after the token and admin-data checks. */
export type AuthContext = Identity & { userId: string };

export interface IdentityStore {
  /** Every Student (through Contact), Teacher and Admin row with this lower-case email. */
  findByEmail(email: string): Promise<Identity[]>;
  /** Point the row at this Supabase user, clearing the id from any other row first. */
  link(identity: Identity, userId: string): Promise<void>;
}

/**
 * The token's email decides who the user is, on every request, so a user whose email
 * is removed from admin data loses access at once (403, test T13).
 * First request: the Supabase user id is stored on the row. If the row already holds a
 * different id, the old Supabase user must be gone (Supabase emails are unique), so the
 * row is re-linked.
 */
export async function resolveIdentity(store: IdentityStore, user: VerifiedUser): Promise<AuthContext> {
  const matches = await store.findByEmail(user.email);
  if (matches.length === 0) {
    throw new HttpError(403, 'not_registered', 'This account is not registered with Skolar. Use the email your college has on file.');
  }
  if (matches.length > 1) {
    console.error(`Email is on ${matches.length} rows (${matches.map((m) => m.role).join(', ')}); refusing sign-in until admin data is fixed.`);
    throw new HttpError(403, 'account_conflict', 'This account needs attention from the college office.');
  }
  const identity = matches[0] as Identity;
  if (identity.authUserId !== user.userId) {
    if (identity.authUserId !== null) {
      console.warn(`Re-linking ${identity.role} ${rowIdOf(identity)} to a new Supabase user.`);
    }
    await store.link(identity, user.userId);
  }
  return { ...identity, authUserId: user.userId, userId: user.userId };
}
