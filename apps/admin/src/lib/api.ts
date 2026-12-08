// Calls the Express API through the /api rewrite, with the signed-in admin's access token.
// Every response is checked against the shared Zod schema.
import { apiErrorSchema } from '@skolar/shared';
import type { z } from 'zod';
import { supabase } from './supabase';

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

interface Options<S extends z.ZodType> {
  schema: S;
  method?: 'GET' | 'POST';
  body?: unknown;
  /** Leave out the token (sign-in routes). */
  anonymous?: boolean;
}

export async function api<S extends z.ZodType>(path: string, { schema, method = 'GET', body, anonymous }: Options<S>): Promise<z.infer<S>> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (!anonymous) {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new ApiError(401, 'unauthorized', 'Sign in to continue.');
    headers.Authorization = `Bearer ${data.session.access_token}`;
  }

  let res: Response;
  try {
    res = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
  } catch {
    throw new ApiError(0, 'network', 'Cannot reach the Skolar server. Check that it is running and try again.');
  }

  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const parsed = apiErrorSchema.safeParse(json);
    if (parsed.success) throw new ApiError(res.status, parsed.data.error.code, parsed.data.error.message);
    throw new ApiError(res.status, 'unknown', res.status >= 500 ? 'The server is waking up or had a problem. Try again in a minute.' : 'Something went wrong.');
  }
  return schema.parse(json);
}
