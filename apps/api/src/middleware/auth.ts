// Order of checks in every handler (CLAUDE.md rule 3): token, then role, then ownership.
// `authenticate` does the token and admin-data lookup; `requireRole` the role.
// Ownership checks live in each handler.
import type { Request, RequestHandler } from 'express';
import type { Role } from '@skolar/shared';
import { resolveIdentity, type AuthContext, type IdentityStore } from '../auth/identity.js';
import type { VerifyToken } from '../auth/token.js';
import { HttpError } from '../lib/http-error.js';

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthContext;
  }
}

export interface AuthDeps {
  verifyToken: VerifyToken;
  identities: IdentityStore;
}

const BEARER = /^Bearer ([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/;

export function authenticate({ verifyToken, identities }: AuthDeps): RequestHandler {
  return async (req, _res, next) => {
    const match = BEARER.exec(req.get('authorization') ?? '');
    if (!match?.[1]) throw new HttpError(401, 'unauthorized', 'Sign in to continue.');
    const user = await verifyToken(match[1]);
    req.auth = await resolveIdentity(identities, user);
    next();
  };
}

export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth || !roles.includes(req.auth.role)) {
      throw new HttpError(403, 'forbidden', 'You do not have access to this.');
    }
    next();
  };
}

/** The signed-in user; only call after `authenticate`. */
export function authOf(req: Request): AuthContext {
  if (!req.auth) throw new Error('authOf() used on a route without authenticate()');
  return req.auth;
}
