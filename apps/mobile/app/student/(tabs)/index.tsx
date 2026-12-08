// Student dashboard (phase 6, port spec section 3): overall ring, subject chips and cards.
// The bell opens notifications; Profile is a tab now.
import type { SubjectAttendance } from '@skolar/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNotifications } from '@/api/academics';
import { useAttendanceSummary, usePrefetchSubjects } from '@/api/attendance';
import { useSession } from '@/auth/session';
import { borders, colors, radii, spacing } from '@/theme';
import { AppText, BellButton, Chip, HomeHeader, LoadError, Loading, OfflineNote, Ring, SubjectCard, toast, useTabBarSpace } from '@/ui';

const ALL = 'all';

export default function StudentDashboard() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const me = useSession((s) => s.me);
  const summary = useAttendanceSummary();
  const notifications = useNotifications();
  const tabSpace = useTabBarSpace();
  const [filter, setFilter] = useState<string>(ALL);
  const [refreshing, setRefreshing] = useState(false);
  // Only after a fresh answer from the server: an offline copy means there is nothing to fetch.
  usePrefetchSubjects(summary.data && summary.data.offlineSince === null ? summary.data.value.subjects.map((s) => s.subjectId) : null);
  if (me?.role !== 'student') return null;

  const data = summary.data?.value;
  const overallSize = Math.min(150, Math.round((2 * height) / 12.5));
  const subjectRing = Math.min(104, Math.round((2 * height) / 18));
  const shown: SubjectAttendance[] = (data?.subjects ?? []).filter((s) => filter === ALL || s.subjectId === filter);

  async function refresh() {
    setRefreshing(true);
    const [result] = await Promise.all([summary.refetch(), notifications.refetch()]);
    setRefreshing(false);
    // With old figures still on screen, a failed refresh is a toast, not an error page.
    if (result.isError && data) toast('Could not refresh. Showing the last figures.', { tone: 'error' });
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.page, { paddingTop: insets.top + spacing.l, paddingBottom: tabSpace }]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          colors={[colors.primary]}
          progressBackgroundColor={colors.surface}
          tintColor={colors.primary}
        />
      }
    >
      <View style={styles.header}>
        <HomeHeader name={me.name} />
        <BellButton unread={notifications.data?.value.unread ?? 0} onPress={() => router.push('/student/notifications')} />
      </View>

      <View style={styles.dashboard}>
        <View style={styles.facts}>
          <AppText variant="title">Dashboard</AppText>
          <Fact label="Name" value={me.name} />
          <Fact label="Registration No" value={me.student.regNo} />
          <Fact label="Branch" value={me.student.branch} />
          <View accessible accessibilityLabel={`Total attendance: ${data ? `${data.overall.attended} of ${data.overall.total}` : 'loading'}`}>
            <AppText variant="bodyLight">Total Attendance</AppText>
            <AppText>
              {data ? data.overall.attended : '–'}
              <AppText tone="primary"> / {data ? data.overall.total : '–'}</AppText>
            </AppText>
          </View>
        </View>
        <Ring percent={data?.overall.percent ?? null} zone={data?.overall.zone ?? null} size={overallSize} stroke={6} label="Overall" />
      </View>
      <OfflineNote since={summary.data?.offlineSince} what="attendance" />

      <AppText variant="title" style={styles.subjectsTitle} accessibilityRole="header">
        Subjects
      </AppText>

      {summary.isPending ? (
        <Loading />
      ) : summary.isError && !data ? (
        <LoadError error={summary.error} onRetry={() => void summary.refetch()} />
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
            style={styles.chipRow}
            accessibilityRole="tablist"
          >
            <Chip label="All" selected={filter === ALL} onPress={() => setFilter(ALL)} />
            {data?.subjects.map((s) => (
              <Chip key={s.subjectId} label={s.name} selected={filter === s.subjectId} onPress={() => setFilter(s.subjectId)} />
            ))}
          </ScrollView>
          <View style={styles.cards}>
            {shown.length === 0 ? (
              <AppText tone="muted">No subjects for this semester yet.</AppText>
            ) : (
              shown.map((s) => (
                <SubjectCard
                  key={s.subjectId}
                  subject={s}
                  ringSize={subjectRing}
                  onPress={() => router.push({ pathname: '/student/subject/[id]', params: { id: s.subjectId } })}
                />
              ))
            )}
          </View>
        </>
      )}
    </ScrollView>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="bodyLight">{label}</AppText>
      <AppText tone="primary" numberOfLines={2}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: spacing.page },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  dashboard: {
    marginTop: spacing.xxl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.l,
    borderWidth: borders.width,
    borderColor: colors.surface,
    borderRadius: radii.panel,
    padding: spacing.l,
  },
  facts: { flex: 1, gap: spacing.s },
  subjectsTitle: { marginTop: spacing.xl },
  chipRow: { marginTop: spacing.m, marginHorizontal: -spacing.page },
  chips: { gap: 6, paddingHorizontal: spacing.page },
  cards: { marginTop: spacing.l, gap: spacing.l },
});
