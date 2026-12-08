// Test doubles for auth: a local ES256 key in place of Supabase's JWKS, and an in-memory
// identity store in place of the database.
import { randomUUID } from 'node:crypto';
import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type CryptoKey } from 'jose';
import type { SessionResponse } from '@skolar/shared';
import { rowIdOf, type Identity, type IdentityStore } from '../../src/auth/identity.js';
import type { CodeService, SignInDirectory } from '../../src/auth/sign-in-codes.js';
import { createTokenVerifier, type VerifyToken } from '../../src/auth/token.js';

export const ISSUER = 'https://test-project.supabase.co/auth/v1';
export const AUDIENCE = 'authenticated';
const KID = 'test-key-1';

export interface TestKeys {
  verifyToken: VerifyToken;
  privateKey: CryptoKey;
  /** A second key the API does not trust. */
  strangerKey: CryptoKey;
}

export async function makeTestKeys(): Promise<TestKeys> {
  const { publicKey, privateKey } = await generateKeyPair('ES256');
  const stranger = await generateKeyPair('ES256');
  const jwk = { ...(await exportJWK(publicKey)), kid: KID, alg: 'ES256', use: 'sig' };
  const verifyToken = createTokenVerifier({ keys: createLocalJWKSet({ keys: [jwk] }), issuer: ISSUER, audience: AUDIENCE });
  return { verifyToken, privateKey, strangerKey: stranger.privateKey };
}

export interface TokenOptions {
  sub?: string;
  email?: string | null;
  role?: string;
  issuer?: string;
  audience?: string;
  /** Seconds from now; negative means already expired. */
  expiresIn?: number;
  key?: CryptoKey;
}

/** A token shaped like a Supabase access token. */
export async function signToken(keys: TestKeys, opts: TokenOptions = {}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const claims: Record<string, unknown> = { role: opts.role ?? 'authenticated', aal: 'aal1' };
  if (opts.email !== null) claims.email = opts.email ?? 'student@example.com';
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'ES256', kid: KID, typ: 'JWT' })
    .setSubject(opts.sub ?? randomUUID())
    .setIssuer(opts.issuer ?? ISSUER)
    .setAudience(opts.audience ?? AUDIENCE)
    .setIssuedAt(now - 60)
    .setExpirationTime(now + (opts.expiresIn ?? 3600))
    .sign(opts.key ?? keys.privateKey);
}

export class MemoryIdentityStore implements IdentityStore {
  constructor(public rows: Identity[]) {}
  links: Array<{ id: string; userId: string }> = [];

  async findByEmail(email: string): Promise<Identity[]> {
    return this.rows.filter((r) => r.email === email).map((r) => ({ ...r }));
  }

  async link(identity: Identity, userId: string): Promise<void> {
    const id = rowIdOf(identity);
    for (const r of this.rows) {
      if (rowIdOf(r) === id) r.authUserId = userId;
      else if (r.authUserId === userId) r.authUserId = null;
    }
    this.links.push({ id, userId });
  }
}

export const demoStudent = (): Extract<Identity, { role: 'student' }> => ({
  role: 'student',
  studentId: '11111111-1111-4111-8111-111111111111',
  authUserId: null,
  email: 'student@example.com',
  name: 'Demo Student',
  regNo: '9900000001',
  branch: 'IT',
  semester: 7,
});

export const demoTeacher = (): Extract<Identity, { role: 'teacher' }> => ({
  role: 'teacher',
  teacherId: '22222222-2222-4222-8222-222222222222',
  authUserId: null,
  email: 'teacher@example.com',
  name: 'Demo Teacher',
  department: 'IT',
});

export const demoAdmin = (): Extract<Identity, { role: 'admin' }> => ({
  role: 'admin',
  adminId: '33333333-3333-4333-8333-333333333333',
  authUserId: null,
  email: 'admin@example.com',
  name: 'Demo Admin',
});

// ---------- backup sign-in codes ----------

export const GOOD_CODE = '123456';

/** Pretends to be Supabase: remembers who was sent a code; GOOD_CODE works for them. */
export class FakeCodeService implements CodeService {
  sent: string[] = [];
  verified: Array<{ email: string; code: string }> = [];
  expired = new Set<string>();
  async sendCode(email: string): Promise<void> {
    this.sent.push(email);
  }
  async verifyCode(email: string, code: string): Promise<SessionResponse | null> {
    this.verified.push({ email, code });
    if (code !== GOOD_CODE || !this.sent.includes(email) || this.expired.has(email)) return null;
    return { access_token: `access-for-${email}`, refresh_token: 'refresh', expires_at: 2_000_000_000 };
  }
}

export const memoryDirectory = (contacts: Record<string, string>, staffEmails: string[]): SignInDirectory => ({
  async emailForRegNo(regNo) {
    return contacts[regNo] ?? null;
  },
  async staffEmail(email) {
    return staffEmails.includes(email) ? email : null;
  },
});

export function fakeCodeDeps(codes = new FakeCodeService()) {
  return {
    codes,
    directory: memoryDirectory({ '9900000001': 'student@example.com' }, ['teacher@example.com']),
    hintSecret: 'test-hint-secret',
    minFailureMs: 0,
  };
}
