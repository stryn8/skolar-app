// Teacher data. Reads go to the server and are copied to the phone; without a connection the
// last copy is shown. Class changes (cancel, move, room, extra) need a connection.
import {
  sessionChangeResponseSchema,
  sessionStudentsResponseSchema,
  sessionsResponseSchema,
  timetableResponseSchema,
  type ExtraClassBody,
  type RescheduleBody,
} from '@skolar/shared';
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import { NetworkError, api } from '@/lib/api';
import { readCache, writeCache } from '@/offline/db';

export const teachingKeys = {
  all: ['teaching'] as const,
  day: (date: string) => ['teaching', 'day', date] as const,
  timetable: ['teaching', 'timetable'] as const,
  sheet: (sessionId: string) => ['teaching', 'sheet', sessionId] as const,
};

/** A server answer, or the phone's copy when offline (`offlineSince` is when it was saved). */
export interface Cached<T> {
  value: T;
  offlineSince: number | null;
}

export async function cached<T>(key: string, path: string, schema: z.ZodType<T>): Promise<Cached<T>> {
  try {
    const value = await api(path, { schema });
    await writeCache(key, value);
    return { value, offlineSince: null };
  } catch (err) {
    if (!(err instanceof NetworkError)) throw err;
    const copy = await readCache<unknown>(key);
    const parsed = copy ? schema.safeParse(copy.value) : null;
    if (!copy || !parsed?.success) throw err;
    return { value: parsed.data, offlineSince: copy.savedAt };
  }
}

export function useClassesOn(date: string | null) {
  return useQuery({
    queryKey: teachingKeys.day(date ?? 'today'),
    queryFn: () => cached(`day:${date ?? 'today'}`, date ? `/sessions?date=${date}` : '/sessions/today', sessionsResponseSchema),
  });
}

export function useTimetable() {
  return useQuery({
    queryKey: teachingKeys.timetable,
    queryFn: () => cached('timetable', '/timetable', timetableResponseSchema),
    staleTime: 10 * 60_000,
  });
}

/** Shared by the attendance sheet and the background prefetch on the Today screen. */
export const sheetQuery = (sessionId: string) =>
  queryOptions({
    queryKey: teachingKeys.sheet(sessionId),
    queryFn: () => cached(`sheet:${sessionId}`, `/sessions/${encodeURIComponent(sessionId)}/students`, sessionStudentsResponseSchema),
  });

export function useSheet(sessionId: string) {
  return useQuery(sheetQuery(sessionId));
}

export type ClassChange =
  | { kind: 'cancel'; sessionId: string }
  | { kind: 'reschedule'; sessionId: string; body: RescheduleBody }
  | { kind: 'room'; sessionId: string; room: string }
  | { kind: 'extra'; body: ExtraClassBody };

function sendChange(change: ClassChange) {
  const schema = sessionChangeResponseSchema;
  switch (change.kind) {
    case 'cancel':
      return api(`/sessions/${encodeURIComponent(change.sessionId)}/cancel`, { method: 'POST', schema });
    case 'reschedule':
      return api(`/sessions/${encodeURIComponent(change.sessionId)}/reschedule`, { method: 'POST', body: change.body, schema });
    case 'room':
      return api(`/sessions/${encodeURIComponent(change.sessionId)}/room`, { method: 'PATCH', body: { room: change.room }, schema });
    case 'extra':
      return api('/sessions/extra', { method: 'POST', body: change.body, schema });
  }
}

export function useClassChange() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: sendChange,
    onSuccess: () => client.invalidateQueries({ queryKey: teachingKeys.all }),
  });
}
