// The only unauthenticated routes (besides /health). Rule 8: never reveal whether a reg no
// or email is on file, and never show a full email.
import { Router, type Request } from 'express';
import {
  codeRequestResponseSchema,
  codeRequestSchema,
  codeVerifySchema,
  maskEmail,
  sessionResponseSchema,
  type CodeRequest,
} from '@skolar/shared';
import { emailHint, type CodeService, type SignInDirectory } from '../auth/sign-in-codes.js';
import { HttpError } from '../lib/http-error.js';
import { RateLimiter } from '../lib/rate-limit.js';

export interface CodeRouteDeps {
  codes: CodeService;
  directory: SignInDirectory;
  /** Secret for the made-up hint (CODE_HINT_SECRET). */
  hintSecret: string;
  /** Wrong-code replies take at least this long, so timing does not reveal unknown numbers. */
  minFailureMs?: number;
  now?: () => number;
}

const WINDOW_MS = 15 * 60_000;
const NEUTRAL =
  'If this is on file, a 6-digit code is on its way to the email your college has. It can take a minute.';

const tooMany = () => new HttpError(429, 'too_many_requests', 'Too many tries. Wait a few minutes and try again.');
const wrongCode = () => new HttpError(400, 'invalid_code', 'That code is wrong or has expired.');

function lookupKey(body: CodeRequest): string {
  return 'regNo' in body ? `reg:${body.regNo.toUpperCase()}` : `email:${body.email}`;
}

export function authCodeRouter(deps: CodeRouteDeps): Router {
  const now = deps.now ?? Date.now;
  const minFailureMs = deps.minFailureMs ?? 800;
  const limits = {
    requestByIp: new RateLimiter(10, WINDOW_MS, now),
    requestByKey: new RateLimiter(3, WINDOW_MS, now),
    verifyByIp: new RateLimiter(20, WINDOW_MS, now),
    verifyByKey: new RateLimiter(5, WINDOW_MS, now),
  };
  // Counted for every input, known or not, so a 429 says nothing about what is on file.
  const limit = (req: Request, byIp: RateLimiter, byKey: RateLimiter, key: string) => {
    const ipOk = byIp.take(req.ip ?? 'unknown');
    const keyOk = byKey.take(key);
    if (!ipOk || !keyOk) throw tooMany();
  };
  const findEmail = (body: CodeRequest) =>
    'regNo' in body ? deps.directory.emailForRegNo(body.regNo) : deps.directory.teacherEmail(body.email);

  const router = Router();

  router.post('/auth/code/request', async (req, res) => {
    const body = codeRequestSchema.parse(req.body);
    const key = lookupKey(body);
    limit(req, limits.requestByIp, limits.requestByKey, key);
    const email = await findEmail(body);
    // Not awaited: the reply takes the same time whether or not an email goes out.
    if (email) void deps.codes.sendCode(email).catch((error: unknown) => console.error('sendCode failed', error));
    // Email path: the hint is always the typed address, masked. It is what the person entered,
    // so it reveals nothing, and a made-up address here would only confuse them.
    const hint = 'email' in body ? maskEmail(body.email) : emailHint(email, deps.hintSecret, key);
    res.json(codeRequestResponseSchema.parse({ message: NEUTRAL, emailHint: hint }));
  });

  router.post('/auth/code/verify', async (req, res) => {
    const started = now();
    const body = codeVerifySchema.parse(req.body);
    limit(req, limits.verifyByIp, limits.verifyByKey, lookupKey(body));
    const email = await findEmail(body);
    const session = email ? await deps.codes.verifyCode(email, body.code) : null;
    if (!session) {
      const wait = minFailureMs - (now() - started);
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      throw wrongCode();
    }
    res.json(sessionResponseSchema.parse(session));
  });

  return router;
}
