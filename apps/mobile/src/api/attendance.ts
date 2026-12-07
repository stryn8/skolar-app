import { attendanceSummarySchema, subjectDetailSchema } from '@skolar/shared';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const attendanceKeys = {
  summary: ['attendance', 'summary'] as const,
  subject: (subjectId: string) => ['attendance', 'subject', subjectId] as const,
};

export function useAttendanceSummary() {
  return useQuery({
    queryKey: attendanceKeys.summary,
    queryFn: () => api('/attendance/summary', { schema: attendanceSummarySchema }),
  });
}

export function useSubjectAttendance(subjectId: string) {
  return useQuery({
    queryKey: attendanceKeys.subject(subjectId),
    queryFn: () => api(`/attendance/subjects/${encodeURIComponent(subjectId)}`, { schema: subjectDetailSchema }),
  });
}
