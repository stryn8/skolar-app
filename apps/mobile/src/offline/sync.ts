// One sync manager, one sync at a time (mobile rules). Sends the outbox oldest first; a repeat
// after a lost reply is harmless because the server returns the first result for a known key.
import { attendanceSavedSchema, labRecordsSavedSchema } from '@skolar/shared';
import { addNetworkStateListener } from 'expo-network';
import { AppState } from 'react-native';
import { create } from 'zustand';
import { useSession } from '@/auth/session';
import { ApiError, api } from '@/lib/api';
import { queryClient } from '@/lib/query';
import { clearLocalData } from './db';
import { confirmSent, nextToSend, noteAttempt, outboxSummary, type MarkKind } from './outbox';

interface SyncState {
  /** Batches waiting per class, by `${sessionId}:${kind}`. */
  waiting: Record<string, number>;
  /** Batches the server refused for good, with its reason. */
  failed: Record<string, string>;
  syncing: boolean;
}

export const useSync = create<SyncState>(() => ({ waiting: {}, failed: {}, syncing: false }));

export const syncKey = (sessionId: string, kind: MarkKind) => `${sessionId}:${kind}`;

/** True while a class has marks saved on this phone that the server has not confirmed. */
export const usePendingSync = (sessionId: string) =>
  useSync((s) => (s.waiting[syncKey(sessionId, 'attendance')] ?? 0) + (s.waiting[syncKey(sessionId, 'lab')] ?? 0) > 0);

export async function refreshSyncState(): Promise<void> {
  const rows = await outboxSummary();
  const waiting: SyncState['waiting'] = {};
  const failed: SyncState['failed'] = {};
  for (const r of rows) {
    if (r.waiting > 0) waiting[syncKey(r.sessionId, r.kind)] = r.waiting;
    if (r.failed > 0) failed[syncKey(r.sessionId, r.kind)] = r.lastError ?? 'The server refused these marks.';
  }
  useSync.setState({ waiting, failed });
}

/** Refused for good: retrying the same batch cannot help. 401/408/429 can, so they wait. */
const isFinal = (err: unknown) => err instanceof ApiError && err.status >= 400 && err.status < 500 && ![401, 408, 429].includes(err.status);

let running: Promise<void> | null = null;
let again = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let failures = 0;

export function requestSync(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  running = run().finally(() => {
    running = null;
    if (again) {
      again = false;
      void requestSync();
    }
  });
  return running;
}

async function run(): Promise<void> {
  useSync.setState({ syncing: true });
  try {
    for (;;) {
      const row = await nextToSend();
      if (!row) break;
      try {
        const path = `/sessions/${encodeURIComponent(row.sessionId)}/${row.kind === 'attendance' ? 'attendance' : 'lab-records'}`;
        const body: unknown = JSON.parse(row.body);
        if (row.kind === 'attendance') await api(path, { method: 'PUT', body, schema: attendanceSavedSchema });
        else await api(path, { method: 'PUT', body, schema: labRecordsSavedSchema });
        await confirmSent(row);
        failures = 0;
        void queryClient.invalidateQueries({ queryKey: ['teaching'] });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Could not save.';
        await noteAttempt(row, message, isFinal(err));
        if (isFinal(err)) continue;
        // Offline or the server is waking up: try again later (2 s, 4 s, ... up to a minute).
        failures += 1;
        retryTimer = setTimeout(() => void requestSync(), Math.min(60_000, 2_000 * 2 ** Math.min(failures, 5)));
        break;
      }
    }
  } finally {
    await refreshSyncState();
    useSync.setState({ syncing: false });
  }
}

/** Start once for a signed-in teacher: sync now, when the app comes back, and when the network returns. */
export function startSync(): () => void {
  void refreshSyncState().then(() => requestSync());
  const app = AppState.addEventListener('change', (state) => {
    if (state === 'active') void requestSync();
  });
  const net = addNetworkStateListener((state) => {
    if (state.isConnected && state.isInternetReachable !== false) void requestSync();
  });
  return () => {
    app.remove();
    net.remove();
    if (retryTimer) clearTimeout(retryTimer);
  };
}

// Nothing from one account stays on the phone for the next (cache, marks and unsent saves).
useSession.subscribe((state, prev) => {
  if (prev.status === 'signedIn' && state.status !== 'signedIn') {
    void clearLocalData().then(() => useSync.setState({ waiting: {}, failed: {} }));
  }
});
