// Student timetable: the week's days and that day's classes, with cancellations, moves,
// extra classes and room changes as the teacher made them.
import { periodTimes, todayInIndia, type ClassSession } from '@skolar/shared';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useClassesOn } from '@/api/teaching';
import { formatDay, formatWhen, periodLabel } from '@/lib/format';
import { borders, colors, radii, spacing } from '@/theme';
import { AppText, DateStrip, LoadError, Loading, OfflineNote, toast, useTabBarSpace } from '@/ui';

export default function StudentTimetable() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const [picked, setPicked] = useState<string | null>(null);
  const today = useClassesOn(null).data?.value.today ?? todayInIndia();
  const date = picked ?? today;
  const day = useClassesOn(date);
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    const result = await day.refetch();
    setRefreshing(false);
    if (result.isError && day.data) toast('Could not refresh. Showing the last list.', { tone: 'error' });
  }

  const sessions = day.data?.value.sessions ?? [];
  return (
    <ScrollView
      contentContainerStyle={[styles.page, { paddingTop: insets.top + spacing.l, paddingBottom: tabSpace }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[colors.primary]} progressBackgroundColor={colors.surface} tintColor={colors.primary} />}
    >
      <AppText variant="title" accessibilityRole="header">
        Timetable
      </AppText>
      <DateStrip selected={date} today={today} onSelect={setPicked} />
      <AppText variant="heading" accessibilityRole="header">
        {date === today ? "Today's classes" : `Classes on ${formatDay(date)}`}
      </AppText>
      <OfflineNote since={day.data?.offlineSince} />
      {day.isPending ? (
        <Loading />
      ) : day.isError && !day.data ? (
        <LoadError error={day.error} onRetry={() => void day.refetch()} />
      ) : sessions.length === 0 ? (
        <AppText tone="muted">No classes on this day.</AppText>
      ) : (
        <View style={styles.list}>
          {sessions.map((s) => (
            <StudentClassCard key={s.sessionId} session={s} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function stateOf(s: ClassSession): { text: string; tone: 'red' | 'amber' | 'muted' | 'primary' } | null {
  if (s.status === 'Cancelled') return { text: 'Cancelled', tone: 'red' };
  if (s.status === 'Rescheduled') return { text: s.movedTo ? `Moved to ${formatWhen(s.movedTo.date, s.movedTo.period, s.periods)}` : 'Moved', tone: 'amber' };
  if (s.status === 'Extra') return { text: 'Extra class', tone: 'primary' };
  if (s.movedFrom) return { text: `Moved from ${formatWhen(s.movedFrom.date, s.movedFrom.period, s.periods)}`, tone: 'primary' };
  return null;
}

function StudentClassCard({ session }: { session: ClassSession }) {
  const time = periodTimes(session.period, session.periods);
  const state = stateOf(session);
  const gone = session.status === 'Cancelled' || session.status === 'Rescheduled';
  return (
    <View
      style={[styles.card, gone && styles.gone]}
      accessible
      accessibilityLabel={`${session.subject.name}, ${periodLabel(session.period, session.periods)}${time ? `, ${time}` : ''}, ${session.room}${state ? `. ${state.text}` : ''}`}
    >
      <AppText variant="small" tone="muted">
        {periodLabel(session.period, session.periods)}
        {time ? `, ${time}` : ''}
      </AppText>
      <AppText variant="subtitle" style={gone && styles.struck}>
        {session.subject.name}
      </AppText>
      <AppText variant="bodyLight">{session.room}</AppText>
      {state ? (
        <AppText variant="label" tone={state.tone} style={styles.state}>
          {state.text}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: spacing.page, gap: spacing.l },
  list: { gap: spacing.m },
  card: { borderWidth: borders.width, borderColor: colors.surface, borderRadius: radii.panel, padding: spacing.l, gap: 2 },
  gone: { opacity: 0.7 },
  struck: { textDecorationLine: 'line-through' },
  state: { marginTop: spacing.s },
});
