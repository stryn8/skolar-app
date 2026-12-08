// Syllabus tab: the student's subjects; each opens its modules or experiments.
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAttendanceSummary } from '@/api/attendance';
import { plural } from '@/lib/format';
import { borders, colors, radii, spacing } from '@/theme';
import { AppText, LoadError, Loading, useTabBarSpace } from '@/ui';

const TYPE_WORDS = { theory: 'Theory', lab: 'Lab', seminar: 'Seminar', project: 'Project' } as const;

export default function SyllabusTab() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const summary = useAttendanceSummary();
  const subjects = summary.data?.value.subjects ?? [];

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + spacing.l, paddingBottom: tabSpace }]}>
      <AppText variant="title" accessibilityRole="header">
        Syllabus
      </AppText>
      {summary.isPending ? (
        <Loading />
      ) : summary.isError && !summary.data ? (
        <LoadError error={summary.error} onRetry={() => void summary.refetch()} />
      ) : (
        <View style={styles.list}>
          {subjects.map((s) => (
            <Pressable
              key={s.subjectId}
              onPress={() => router.push({ pathname: '/student/syllabus/[id]', params: { id: s.subjectId } })}
              accessibilityRole="button"
              accessibilityLabel={`${s.name}, ${TYPE_WORDS[s.type]}. Opens the syllabus.`}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={styles.text}>
                <AppText variant="subtitle">{s.name}</AppText>
                <AppText variant="small" tone="muted">
                  {s.code}, {TYPE_WORDS[s.type]}, {plural(s.credits, 'credit')}
                </AppText>
              </View>
              <AppText variant="label" tone="primary">
                Open
              </AppText>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: spacing.page, gap: spacing.l },
  list: { gap: spacing.m },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.m, borderWidth: borders.width, borderColor: colors.surface, borderRadius: radii.panel, padding: spacing.l },
  pressed: { backgroundColor: colors.surface },
  text: { flex: 1, gap: 2 },
});
