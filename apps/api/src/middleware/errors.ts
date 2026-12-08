import type { ErrorRequestHandler, RequestHandler } from 'express';
import type { ApiError } from '@skolar/shared';
import { ZodError } from 'zod';
import { HttpError } from '../lib/http-error.js';

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new HttpError(404, 'not_found', 'Not found'));
};

/** The one central error handler. Never sends stack traces. */
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  let status = 500;
  let body: ApiError = { error: { code: 'internal', message: 'Something went wrong' } };

  if (err instanceof HttpError) {
    status = err.status;
    body = { error: { code: err.code, message: err.message } };
  } else if (err instanceof ZodError) {
    status = 400;
    body = { error: { code: 'invalid_input', message: 'Some fields are missing or wrong' } };
  } else if (isBodyParseError(err)) {
    status = 400;
    body = { error: { code: 'invalid_json', message: 'Request body is not valid JSON' } };
  } else {
    console.error(err);
  }

  res.status(status).json(body);
};

function isBodyParseError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { type?: unknown }).type === 'entity.parse.failed';
}
