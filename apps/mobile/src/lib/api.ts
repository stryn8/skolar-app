// The one way the app talks to the Skolar API. Adds the Supabase access token, refreshes it
// once if the API says it expired, and turns `{ error: { code, message } }` into ApiError.
import { apiErrorSchema } from '@skolar/shared';
import type { z } from 'zod';
import { config } from '@/config';
import { supabase } from './supabase';

/** The API answered with an error (status and code from the server). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** No answer: offline, or the server is waking up and took too long. */
export class NetworkError extends Error {
  constructor(message = 'Cannot reach Skolar. Check your connection and try again.') {
    super(message);
    this.name = 'NetworkError';
  }
}

export interface ApiOptions<T> {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Response schema from packages/shared; the reply is checked before use. */
  schema: z.ZodType<T>;
  /** false for the backup sign-in routes, which need no token. */
  auth?: boolean;
  /** The free Render server can take about a minute to wake up. */
  timeoutMs?: number;
}

async function send(path: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(`${config.apiUrl}${path}`, { ...init, signal: controller.signal });
  } catch {
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
  }
}

async function accessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new ApiError(401, 'unauthorized', 'Sign in to continue.');
  return data.session.access_token;
}

export async function api<T>(path: string, options: ApiOptions<T>): Promise<T> {
  const { method = 'GET', body, schema, auth = true, timeoutMs = 75_000 } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const init = (token?: string): RequestInit => ({
    method,
    headers: token ? { ...headers, Authorization: `Bearer ${token}` } : headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  let res = await send(path, init(auth ? await accessToken() : undefined), timeoutMs);
  const payload = async () => res.json().catch(() => null) as Promise<unknown>;
  let json = await payload();

  if (auth && res.status === 401 && apiErrorSchema.safeParse(json).data?.error.code === 'token_expired') {
    const { data, error } = await supabase.auth.refreshSession();
    if (!error && data.session) {
      res = await send(path, init(data.session.access_token), timeoutMs);
      json = await payload();
    }
  }

  if (!res.ok) {
    const parsed = apiErrorSchema.safeParse(json);
    throw parsed.success
      ? new ApiError(res.status, parsed.data.error.code, parsed.data.error.message)
      : new ApiError(res.status, 'unknown', 'Something went wrong. Try again.');
  }
  return schema.parse(json);
}
