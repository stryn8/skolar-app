// Subject detail (phase 6): the ring, then a month calendar of classes and the chosen day's classes.
import type { SubjectSession } from '@skolar/shared';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAttendanceSummary, useSubjectAttendance } from '@/api/attendance';
import { monthOfIso, monthRange, todayIso, type MonthIndex } from '@/lib/calendar';
import { eligibilityNote, formatDay } from '@/lib/format';
import { borders, colors, radii, spacing } from '@/theme';
import { Advice, AppText, BackHeader, LoadError, Loading, MonthCalendar, OfflineNote, Ring, toast } from '@/ui';

export default function SubjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const detail = useSubjectAttendance(id);
  // The name is already known from the dashboard, so the header shows at once.
  const fromSummary = useAttendanceSummary().data?.value.subjects.find((s) => s.subjectId === id);
  const subject = detail.data?.value.subject ?? fromSummary;
  const [refreshing, setRefreshing] = useState(false);
  const [pickedMonth, setPickedMonth] = useState<MonthIndex | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  const sessions = useMemo(() => detail.data?.value.sessions ?? [], [detail.data]);
  const today = todayIso();
  const range = monthRange(sessions, today);
  // Opens on the month of the latest class up to today (sessions come newest first).
  const latest = sessions.find((s) => s.date <= today)?.date ?? sessions[0]?.date ?? null;
  const month = pickedMonth ?? monthOfIso(latest ?? today);
  // The chosen day, or else the latest class day of the month shown.
  const selected =
    picked && monthOfIso(picked) === month ? picked : (sessions.find((s) => s.date <= today && monthOfIso(s.date) === month)?.date ?? null);
  const dayClasses = selected ? sessions.filter((s) => s.date === selected).sort((a, b) => a.period - b.period) : [];

  async function refresh() {
    setRefreshing(true);
    const result = await detail.refetch();
    setRefreshing(false);
    if (result.isError && detail.data) toast('Could not refresh. Showing the last classes.', { tone: 'error' });
  }

  const note = subject ? eligibilityNote(subject) : null;

  return (
    <View style={styles.flex}>
      <BackHeader title={subject?.name ?? 'Subject'} />
      <ScrollView
        contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + spacing.xxl }]}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[colors.primary]} progressBackgroundColor={colors.surface} tintColor={colors.primary} />
        }
      >
        {subject ? (
          <View style={[styles.panel, styles.summary]}>
            <Ring percent={subject.percent} zone={subject.zone} size={132} stroke={6} />
            <View style={styles.summaryText}>
              <AppText variant="bodyLight">
                Attended <AppText>{subject.attended}</AppText> of <AppText>{subject.total}</AppText>
              </AppText>
              <Advice subject={subject} />
              {note ? (
                <AppText variant="label" tone={subject.eligibility === 'notEligible' ? 'red' : 'amber'}>
                  {note}
                </AppText>
              ) : null}
            </View>
          </View>
        ) : null}

        <View style={styles.titleBlock}>
          <AppText variant="title" accessibilityRole="header">
            Classes
          </AppText>
          <AppText variant="small" tone="muted">
            Tap a date to see its classes. Cancelled and moved classes are not counted.
          </AppText>
          <OfflineNote since={detail.data?.offlineSince} what="classes" />
        </View>

        {detail.isPending ? <Loading message="Loading the classes…" /> : null}
        {detail.isError && !detail.data ? <LoadError error={detail.error} onRetry={() => void detail.refetch()} /> : null}
        {detail.isSuccess && !range ? <AppText tone="muted">No classes yet.</AppText> : null}

        {range ? (
          <View style={[styles.panel, styles.calendar]}>
            <MonthCalendar
              month={month}
              sessions={sessions}
              today={today}
              canGoBack={month > range.first}
              canGoForward={month < range.last}
              onMonthChange={setPickedMonth}
              selected={selected}
              onSelect={setPicked}
            />
          </View>
        ) : null}

        {range ? (
          <View style={styles.day}>
            {selected ? (
              <AppText variant="label" accessibilityRole="header">
                {formatDay(selected)}
              </AppText>
            ) : null}
            {dayClasses.length === 0 ? (
              <AppText variant="small" tone="muted" style={styles.noClass}>
                {selected ? 'No class on this day.' : 'No classes yet this month.'}
              </AppText>
            ) : (
              dayClasses.map((s, i) => (
                <View key={s.sessionId}>
                  {i > 0 ? <View style={styles.separator} /> : null}
                  <SessionRow session={s} />
                </View>
              ))
            )}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function SessionRow({ session }: { session: SubjectSession }) {
  const status = describe(session);
  const periods = periodText(session);
  const record = lab(session);
  return (
    <View style={styles.row} accessible accessibilityLabel={`Period ${periods}, ${session.room}. ${status.text}. ${record ?? ''}`}>
      <View style={styles.flex}>
        <AppText>{session.status === 'Extra' ? `Extra class, period ${periods}` : `Period ${periods}`}</AppText>
        <AppText variant="small" tone="muted">
          {session.room}
        </AppText>
      </View>
      <View style={styles.right}>
        <AppText variant="label" tone={status.tone}>
          {status.text}
        </AppText>
        {record ? (
          <AppText variant="caption" tone={session.labRecord ? 'muted' : 'amber'}>
            {record}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

function periodText(s: SubjectSession): string {
  return s.periods > 1 ? `${s.period}–${s.period + s.periods - 1}` : String(s.period);
}

function describe(s: SubjectSession): { text: string; tone: 'primary' | 'red' | 'muted' } {
  if (s.status === 'Cancelled') return { text: 'Cancelled', tone: 'muted' };
  if (s.status === 'Rescheduled') return { text: 'Moved', tone: 'muted' };
  if (s.mark === 'Present') return { text: 'Present', tone: 'primary' };
  if (s.mark === 'Absent') return { text: 'Absent', tone: 'red' };
  return { text: 'Not marked yet', tone: 'muted' };
}

function lab(s: SubjectSession): string | null {
  if (s.labRecord === null) return null;
  return s.labRecord ? 'Record submitted' : 'Record not submitted';
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingHorizontal: spacing.page, gap: spacing.l },
  calendar: { paddingHorizontal: spacing.s },
  panel: { borderWidth: borders.width, borderColor: colors.surface, borderRadius: radii.panel, padding: spacing.l },
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.l },
  summaryText: { flex: 1, gap: spacing.xs },
  titleBlock: { marginTop: spacing.s, gap: spacing.xs },
  day: { gap: spacing.xs },
  noClass: { paddingVertical: spacing.m },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.m, gap: spacing.m },
  right: { alignItems: 'flex-end', gap: 2 },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: colors.surface },
});
