// Grades (phase 8c): released marks only. SGPA and CGPA rings filled by grade points out of 10,
// one card per subject with its grade ring, tap a card for the marks behind it.
import type { SubjectGrade } from '@skolar/shared';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGrades } from '@/api/academics';
import { plural } from '@/lib/format';
import { borders, colors, radii, spacing } from '@/theme';
import { AppText, LoadError, Loading, OfflineNote, Ring, toast, useTabBarSpace } from '@/ui';

const twoDp = (n: number | null) => (n === null ? '–' : n.toFixed(2));
const failed = (g: SubjectGrade['grade']) => g === 'F' || g === 'Ab';

export default function GradesScreen() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const { height } = useWindowDimensions();
  const grades = useGrades();
  const [open, setOpen] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const data = grades.data?.value;
  const bigRing = Math.min(130, Math.round((2 * height) / 14));
  const smallRing = Math.min(84, Math.round((2 * height) / 22));

  async function refresh() {
    setRefreshing(true);
    const result = await grades.refetch();
    setRefreshing(false);
    if (result.isError && data) toast('Could not refresh. Showing the last grades.', { tone: 'error' });
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.page, { paddingTop: insets.top + spacing.l, paddingBottom: tabSpace }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[colors.primary]} progressBackgroundColor={colors.surface} tintColor={colors.primary} />}
    >
      <AppText variant="title" accessibilityRole="header">
        Grades
      </AppText>
      <OfflineNote since={grades.data?.offlineSince} what="grades" />

      {grades.isPending ? (
        <Loading />
      ) : grades.isError && !data ? (
        <LoadError error={grades.error} onRetry={() => void grades.refetch()} />
      ) : data ? (
        <>
          <View style={styles.panel}>
            <View style={styles.rings}>
              <GpaRing label={`SGPA, sem ${data.semester}`} value={data.sgpa} size={bigRing} />
              <GpaRing label="CGPA" value={data.cgpa} size={bigRing} />
            </View>
            {data.percentage !== null ? (
              <AppText variant="bodyLight" style={styles.center}>
                Percentage <AppText tone="primary">{data.percentage.toFixed(2)}%</AppText>
              </AppText>
            ) : null}
            {data.waiting > 0 ? (
              <AppText variant="small" tone="muted" style={styles.center}>
                {plural(data.waiting, 'subject')} not out yet. SGPA counts released subjects only.
              </AppText>
            ) : null}
          </View>

          <AppText variant="heading" accessibilityRole="header">
            Semester {data.semester}
          </AppText>
          {data.subjects.length === 0 ? (
            <AppText tone="muted">No marks are out for this semester yet.</AppText>
          ) : (
            data.subjects.map((s) => (
              <SubjectGradeCard key={s.subjectId} subject={s} ringSize={smallRing} open={open === s.subjectId} onPress={() => setOpen(open === s.subjectId ? null : s.subjectId)} />
            ))
          )}

          {data.past.length > 0 ? (
            <>
              <AppText variant="heading" accessibilityRole="header">
                Earlier semesters
              </AppText>
              <View style={styles.pastList}>
                {data.past.map((p) => (
                  <View key={p.semester} style={styles.pastRow} accessible accessibilityLabel={`Semester ${p.semester}, SGPA ${p.sgpa.toFixed(2)}, ${plural(p.credits, 'credit')}`}>
                    <View>
                      <AppText>Semester {p.semester}</AppText>
                      <AppText variant="caption" tone="muted">
                        {plural(p.credits, 'credit')}
                      </AppText>
                    </View>
                    <AppText variant="label" tone="primary">
                      SGPA {p.sgpa.toFixed(2)}
                    </AppText>
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </>
      ) : null}
    </ScrollView>
  );
}

function GpaRing({ label, value, size }: { label: string; value: number | null; size: number }) {
  return (
    <Ring
      percent={value === null ? null : value * 10}
      zone={null}
      color={value === null ? colors.muted : colors.primary}
      size={size}
      stroke={6}
      display={twoDp(value)}
      label={label}
      accessibilityLabel={`${label} ${value === null ? 'not out yet' : `${value.toFixed(2)} out of 10`}`}
    />
  );
}

function SubjectGradeCard({ subject, ringSize, open, onPress }: { subject: SubjectGrade; ringSize: number; open: boolean; onPress: () => void }) {
  const bad = failed(subject.grade);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={`${subject.name}, grade ${subject.grade}, ${subject.gradePoints} points, ${plural(subject.credits, 'credit')}${subject.total === null ? ', absent' : `, ${subject.total} out of 100`}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.cardTop}>
        <View style={styles.cardText}>
          <AppText variant="subtitle" numberOfLines={2}>
            {subject.name}
          </AppText>
          <AppText variant="bodyLight">
            {subject.total === null ? 'Absent' : `Total ${subject.total}/100`}
          </AppText>
          <AppText variant="small" tone="muted">
            {plural(subject.credits, 'credit')}, {subject.gradePoints} grade points
          </AppText>
        </View>
        <Ring
          percent={subject.gradePoints * 10}
          zone={null}
          color={bad ? colors.red : colors.primary}
          size={ringSize}
          stroke={5}
          display={subject.grade}
          accessibilityLabel={`Grade ${subject.grade}`}
        />
      </View>
      {open && subject.parts.length > 0 ? (
        <View style={styles.parts}>
          {subject.parts.map((p) => (
            <View key={p.key} style={styles.partRow}>
              <AppText variant="bodyLight">{p.label}</AppText>
              <AppText>
                {p.score}
                <AppText tone="muted">/{p.max}</AppText>
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: spacing.page, gap: spacing.l },
  panel: { borderWidth: borders.width, borderColor: colors.surface, borderRadius: radii.panel, padding: spacing.l, gap: spacing.m },
  rings: { flexDirection: 'row', justifyContent: 'space-around' },
  center: { textAlign: 'center' },
  card: { borderWidth: borders.width, borderColor: colors.surface, borderRadius: radii.panel, padding: spacing.l },
  pressed: { backgroundColor: colors.surface },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.l },
  cardText: { flex: 1, gap: 2 },
  parts: { marginTop: spacing.m, paddingTop: spacing.m, borderTopWidth: 1, borderTopColor: colors.surface, gap: spacing.s },
  partRow: { flexDirection: 'row', justifyContent: 'space-between' },
  pastList: { borderWidth: borders.width, borderColor: colors.surface, borderRadius: radii.panel },
  pastRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.l, paddingVertical: spacing.m },
});
