// Teacher marks entry. Marks are typed in by hand and need a connection to save (attendance is
// the only offline flow). Saved marks stay Draft until the teacher sends them for release.
import {
  marksSavedSchema,
  marksSheetSchema,
  marksSubmittedSchema,
  teacherMarksListSchema,
  type MarksBatch,
} from '@skolar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const marksKeys = {
  all: ['marks'] as const,
  list: ['marks', 'list'] as const,
  sheet: (subjectId: string) => ['marks', 'sheet', subjectId] as const,
};

const path = (subjectId: string) => `/marks/${encodeURIComponent(subjectId)}`;

export function useMarksList() {
  return useQuery({ queryKey: marksKeys.list, queryFn: () => api('/marks', { schema: teacherMarksListSchema }) });
}

export function useMarksSheet(subjectId: string) {
  return useQuery({ queryKey: marksKeys.sheet(subjectId), queryFn: () => api(path(subjectId), { schema: marksSheetSchema }) });
}

export function useSaveMarks(subjectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (entries: MarksBatch['entries']) => api(path(subjectId), { method: 'PUT', body: { entries }, schema: marksSavedSchema }),
    onSuccess: () => client.invalidateQueries({ queryKey: marksKeys.all }),
  });
}

export function useSubmitMarks(subjectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api(`${path(subjectId)}/submit`, { method: 'POST', body: {}, schema: marksSubmittedSchema }),
    onSuccess: () => client.invalidateQueries({ queryKey: marksKeys.all }),
  });
}
