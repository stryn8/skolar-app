// Student attendance. Reads go to the server and are copied to the phone; without a connection
// (or while the free server is waking up) the last copy is shown with `offlineSince` set.
import { attendanceSummarySchema, subjectDetailSchema } from '@skolar/shared';
import { useQuery } from '@tanstack/react-query';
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

export function useSubjectAttendance(subjectId: string) {
  return useQuery({
    queryKey: attendanceKeys.subject(subjectId),
    queryFn: () => cached(`attendance:subject:${subjectId}`, `/attendance/subjects/${encodeURIComponent(subjectId)}`, subjectDetailSchema),
  });
}
