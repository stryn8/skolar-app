// Server data lives in TanStack Query; Zustand only holds the session (mobile rules).
import { QueryClient, focusManager } from '@tanstack/react-query';
import { AppState } from 'react-native';
import { useSession } from '@/auth/session';
import { ApiError } from './api';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // A 4xx will not fix itself; a network error or a waking server might.
      retry: (failures, error) => !(error instanceof ApiError && error.status < 500) && failures < 2,
    },
  },
});

// Refetch stale data when the app comes back to the front.
focusManager.setEventListener((setFocused) => {
  const sub = AppState.addEventListener('change', (state) => setFocused(state === 'active'));
  return () => sub.remove();
});

// Nothing from one account may show for the next one.
useSession.subscribe((state, prev) => {
  if (prev.status === 'signedIn' && state.status !== 'signedIn') queryClient.clear();
});
