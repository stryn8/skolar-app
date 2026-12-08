import { AppText } from './AppText';

/** "Offline. Showing the copy saved at 10:42 am." under a heading, when data came from the phone. */
export function OfflineNote({ since, what = 'list' }: { since: number | null | undefined; what?: string }) {
  if (!since) return null;
  const time = new Date(since).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  return (
    <AppText variant="small" tone="amber">
      Offline. Showing the {what} saved at {time}.
    </AppText>
  );
}
