// Verifies Supabase access tokens (CLAUDE.md rule 3: identity comes only from the token).
import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';
import { HttpError } from '../lib/http-error.js';
import { requireEnv } from '../load-env.js';

export interface VerifiedUser {
  /** Supabase auth.users id (the token's `sub`). */
  userId: string;
  /** Lower-cased email from the token. */
  email: string;
}

export type VerifyToken = (token: string) => Promise<VerifiedUser>;

export interface TokenVerifierOptions {
  keys: JWTVerifyGetKey;
  issuer: string;
  audience: string;
}

/** Supabase signs with asymmetric keys (this project: ES256). HS256 is never accepted. */
const ALGORITHMS = ['ES256', 'RS256'];

const claimsSchema = z.object({
  sub: z.uuid(),
  email: z.email(),
  role: z.literal('authenticated'),
});

const signInAgain = () => new HttpError(401, 'unauthorized', 'Sign in to continue.');

export function createTokenVerifier({ keys, issuer, audience }: TokenVerifierOptions): VerifyToken {
  return async (token) => {
    let payload: unknown;
    try {
      ({ payload } = await jwtVerify(token, keys, { issuer, audience, algorithms: ALGORITHMS }));
    } catch (error) {
      if (error instanceof errors.JWTExpired) {
        throw new HttpError(401, 'token_expired', 'Your session has expired. Sign in again.');
      }
      if (error instanceof errors.JOSEError && !(error instanceof errors.JWKSTimeout)) throw signInAgain();
      // Could not fetch the signing keys: our problem, not the user's.
      console.error('Token check failed: signing keys unavailable', error);
      throw new HttpError(503, 'auth_unavailable', 'Sign-in check is unavailable. Try again in a minute.');
    }
    const claims = claimsSchema.safeParse(payload);
    if (!claims.success) throw signInAgain();
    return { userId: claims.data.sub, email: claims.data.email.trim().toLowerCase() };
  };
}

/** The real verifier: keys from the project's JWKS endpoint (cached by jose). */
export function supabaseTokenVerifier(): VerifyToken {
  return createTokenVerifier({
    keys: createRemoteJWKSet(new URL(requireEnv('SUPABASE_JWKS_URL'))),
    issuer: requireEnv('SUPABASE_JWT_ISSUER'),
    audience: requireEnv('SUPABASE_JWT_AUDIENCE'),
  });
}
