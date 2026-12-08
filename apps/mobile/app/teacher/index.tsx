// Teacher home (phase 7a): the day's classes, a week strip to open earlier classes, and the
// way into the timetable and extra classes.
import { todayInIndia, type ClassSession } from '@skolar/shared';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNotifications } from '@/api/academics';
import { sheetQuery, useClassesOn } from '@/api/teaching';
import { useSession } from '@/auth/session';
import { formatDay } from '@/lib/format';
import { ClassCard, canOpenSheet } from '@/teacher/ClassCard';
import { ChangeClassSheet, ExtraClassSheet, type ChangeMode } from '@/teacher/ChangeSheets';
import { colors, spacing } from '@/theme';
import { AppText, Avatar, BellButton, Button, DateStrip, HomeHeader, LoadError, Loading, toast } from '@/ui';

export default function TeacherToday() {
  const insets = useSafeAreaInsets();
  const me = useSession((s) => s.me);
  const [picked, setPicked] = useState<string | null>(null);
  // "Today" comes from the server (India date) once known; the phone's guess until then.
  const today = useClassesOn(null).data?.value.today ?? todayInIndia();
  const unread = useNotifications().data?.value.unread ?? 0;
  const date = picked ?? today;
  const day = useClassesOn(date);
  const [refreshing, setRefreshing] = useState(false);
  const [changing, setChanging] = useState<{ session: ClassSession; mode: ChangeMode } | null>(null);
  const [extra, setExtra] = useState(false);

  const sessions = day.data?.value.sessions ?? [];
  useKeepSheetsOffline(sessions, today);
  if (me?.role !== 'teacher') return null;

  async function refresh() {
    setRefreshing(true);
    const result = await day.refetch();
    setRefreshing(false);
    if (result.isError && day.data) toast('Could not refresh. Showing the last list.', { tone: 'error' });
  }

  const offline = day.data?.offlineSince;
  const title = date === today ? "Today's classes" : `Classes on ${formatDay(date)}`;

  return (
    <View style={styles.flex}>
      <ScrollView
        contentContainerStyle={[styles.page, { paddingTop: insets.top + spacing.l, paddingBottom: insets.bottom + spacing.xxl }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[colors.primary]} progressBackgroundColor={colors.surface} tintColor={colors.primary} />}
      >
        <View style={styles.header}>
          <HomeHeader name={me.name} />
          <View style={styles.headerButtons}>
            <BellButton unread={unread} onPress={() => router.push('/teacher/notifications')} />
            <Avatar name={me.name} onPress={() => router.push('/teacher/profile')} />
          </View>
        </View>

        <View style={styles.tools}>
          <View style={styles.flex}>
            <Button variant="secondary" label="Timetable" onPress={() => router.push('/teacher/timetable')} />
          </View>
          <View style={styles.flex}>
            <Button variant="secondary" label="Extra class" onPress={() => setExtra(true)} />
          </View>
        </View>

        <DateStrip selected={date} today={today} onSelect={setPicked} />

        <View style={styles.titleBlock}>
          <AppText variant="title" accessibilityRole="header">
            {title}
          </AppText>
          {offline ? (
            <AppText variant="small" tone="amber">
              Offline. Showing the list saved at {new Date(offline).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}.
            </AppText>
          ) : null}
        </View>

        {day.isPending ? (
          <Loading message="Loading your classes…" />
        ) : day.isError && !day.data ? (
          <LoadError error={day.error} onRetry={() => void day.refetch()} />
        ) : sessions.length === 0 ? (
          <AppText tone="muted">No classes on this day.</AppText>
        ) : (
          <View style={styles.list}>
            {sessions.map((s) => (
              <ClassCard
                key={s.sessionId}
                session={s}
                today={today}
                onOpen={() => router.push({ pathname: '/teacher/class/[id]', params: { id: s.sessionId } })}
                onChange={() => setChanging({ session: s, mode: 'menu' })}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <ChangeClassSheet
        session={changing?.session ?? null}
        today={today}
        mode={changing?.mode ?? 'menu'}
        onMode={(mode) => setChanging((c) => (c ? { ...c, mode } : c))}
        onClose={() => setChanging(null)}
      />
      <ExtraClassSheet visible={extra} today={today} initialDate={date} onClose={() => setExtra(false)} />
    </View>
  );
}

/**
 * Fetch the attendance sheets of the shown day's open classes in the background, so they are
 * on the phone before the teacher walks into a room with no signal (test T4).
 */
function useKeepSheetsOffline(sessions: ClassSession[], today: string) {
  const client = useQueryClient();
  const key = sessions
    .filter((s) => canOpenSheet(s, today))
    .map((s) => s.sessionId)
    .join(',');
  useEffect(() => {
    if (!key) return;
    for (const id of key.split(',')) void client.prefetchQuery(sheetQuery(id));
  }, [key, client]);
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingHorizontal: spacing.page, gap: spacing.l },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  headerButtons: { flexDirection: 'row', gap: spacing.s },
  tools: { flexDirection: 'row', gap: spacing.m },
  titleBlock: { gap: spacing.xs, marginTop: spacing.s },
  list: { gap: spacing.m },
});
