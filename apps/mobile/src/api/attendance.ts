// Student attendance. Reads go to the server and are copied to the phone; without a connection
// (or while the free server is waking up) the last copy is shown with `offlineSince` set.
import { attendanceSummarySchema, subjectDetailSchema } from '@skolar/shared';
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { cached } from './teaching';

export const attendanceKeys = {
  summary: ['attendance', 'summary'] as const,
  subject: (subjectId: string) => ['attendance', 'subject', subjectId] as const,
};

export function useAttendanceSummary() {
  return useQuery({
    queryKey: attendanceKeys.summary,
    queryFn: () => cached('attendance:summary', '/attendance/summary', attendanceSummarySchema),
  });
}

/** Shared by the subject screen and the background prefetch on the home screen. */
const subjectQuery = (subjectId: string) =>
  queryOptions({
    queryKey: attendanceKeys.subject(subjectId),
    queryFn: () => cached(`attendance:subject:${subjectId}`, `/attendance/subjects/${encodeURIComponent(subjectId)}`, subjectDetailSchema),
  });

export function useSubjectAttendance(subjectId: string) {
  return useQuery(subjectQuery(subjectId));
}

/**
 * Once the home screen has fresh figures, quietly loads every subject's classes so each one
 * is saved on the phone and opens offline too.
 */
export function usePrefetchSubjects(subjectIds: string[] | null) {
  const client = useQueryClient();
  const key = subjectIds?.join(',') ?? '';
  useEffect(() => {
    if (!key) return;
    for (const id of key.split(',')) void client.prefetchQuery(subjectQuery(id));
  }, [key, client]);
}
