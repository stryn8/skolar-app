// Notification history for students and teachers, newest first. Opening the screen marks
// everything read; the dots stay until the next visit so the reader sees what was new.
import type { AppNotification, NotificationType } from '@skolar/shared';
import { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMarkAllRead, useNotifications } from '@/api/academics';
import { colors, radii, spacing, borders } from '@/theme';
import { AppText } from './AppText';
import { BackHeader } from './BackHeader';
import { LoadError, Loading } from './LoadState';
import { OfflineNote } from './OfflineNote';

const BAR: Record<NotificationType, string> = {
  ClassCancelled: colors.red,
  ClassRescheduled: colors.amber,
  ExtraClass: colors.primary,
  RoomChange: colors.amber,
  LowAttendance: colors.red,
  GradeReleased: colors.primary,
};

function when(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
  return `${day}, ${time}`;
}

export function NotificationList() {
  const insets = useSafeAreaInsets();
  const list = useNotifications();
  const markAll = useMarkAllRead();
  const [refreshing, setRefreshing] = useState(false);
  const data = list.data?.value;
  const unread = data?.unread ?? 0;

  useEffect(() => {
    if (unread > 0 && !list.data?.offlineSince && !markAll.isPending) markAll.mutate();
    // Run once the list has loaded with unread items.
  }, [unread > 0, list.data?.offlineSince]);

  return (
    <View style={styles.flex}>
      <BackHeader title="Notifications" />
      <ScrollView
        contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + spacing.xxl }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await list.refetch();
              setRefreshing(false);
            }}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
            tintColor={colors.primary}
          />
        }
      >
        <OfflineNote since={list.data?.offlineSince} />
        {list.isPending ? (
          <Loading />
        ) : list.isError && !data ? (
          <LoadError error={list.error} onRetry={() => void list.refetch()} />
        ) : data && data.notifications.length === 0 ? (
          <AppText tone="muted">Nothing yet. Class changes, low attendance and released grades show up here.</AppText>
        ) : (
          data?.notifications.map((n) => <Row key={n.notificationId} n={n} />)
        )}
      </ScrollView>
    </View>
  );
}

function Row({ n }: { n: AppNotification }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${n.read ? '' : 'New. '}${n.title}. ${n.body} ${when(n.createdAt)}`}>
      <View style={[styles.bar, { backgroundColor: BAR[n.type] }]} />
      <View style={styles.text}>
        <View style={styles.titleRow}>
          <AppText variant="label" style={styles.title}>
            {n.title}
          </AppText>
          {n.read ? null : <View style={styles.dot} />}
        </View>
        <AppText variant="bodyLight">{n.body}</AppText>
        <AppText variant="caption" tone="muted">
          {when(n.createdAt)}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingHorizontal: spacing.page, gap: spacing.m, paddingTop: spacing.s },
  row: { flexDirection: 'row', gap: spacing.m, borderWidth: borders.width, borderColor: colors.surface, borderRadius: radii.card, paddingVertical: spacing.m, paddingRight: spacing.l, overflow: 'hidden' },
  bar: { width: 4, alignSelf: 'stretch', borderRadius: 2, marginLeft: spacing.s },
  text: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  title: { flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
});
