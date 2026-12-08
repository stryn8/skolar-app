// Grades, syllabus and notifications. Reads keep a copy on the phone, so they still show
// (with an "offline" note) while the free server sleeps or there is no connection.
import {
  gradesResponseSchema,
  markReadResponseSchema,
  notificationsResponseSchema,
  syllabusResponseSchema,
  type NotificationsResponse,
} from '@skolar/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cached, type Cached } from './teaching';

export const academicKeys = {
  grades: ['academics', 'grades'] as const,
  syllabus: (subjectId: string) => ['academics', 'syllabus', subjectId] as const,
  notifications: ['academics', 'notifications'] as const,
};

export function useGrades() {
  return useQuery({ queryKey: academicKeys.grades, queryFn: () => cached('grades', '/grades', gradesResponseSchema) });
}

export function useSyllabus(subjectId: string) {
  return useQuery({
    queryKey: academicKeys.syllabus(subjectId),
    queryFn: () => cached(`syllabus:${subjectId}`, `/subjects/${encodeURIComponent(subjectId)}/syllabus`, syllabusResponseSchema),
    staleTime: 60 * 60_000,
  });
}

export function useNotifications() {
  return useQuery({ queryKey: academicKeys.notifications, queryFn: () => cached('notifications', '/notifications', notificationsResponseSchema) });
}

/** Unread count for the bell on the home screens. */
export const useUnreadCount = () => useNotifications().data?.value.unread ?? 0;

/** Marks every notification read. The open list keeps its dots until the next refresh. */
export function useMarkAllRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api('/notifications/read', { method: 'POST', body: {}, schema: markReadResponseSchema }),
    onSuccess: ({ unread }) => {
      client.setQueryData<Cached<NotificationsResponse>>(academicKeys.notifications, (old) => (old ? { ...old, value: { ...old.value, unread } } : old));
    },
  });
}
