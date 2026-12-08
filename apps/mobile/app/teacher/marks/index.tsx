// Marks: the teacher's subjects and how far each one's marks have got.
import type { TeacherMarksSubject } from '@skolar/shared';
import { router } from 'expo-router';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMarksList } from '@/api/marks';
import { borders, colors, radii, spacing } from '@/theme';
import { AppText, BackHeader, LoadError, Loading } from '@/ui';

/** One line on where the subject's marks stand, and its colour. */
function progress(s: TeacherMarksSubject): { text: string; tone: 'primary' | 'amber' | 'muted' } {
  if (s.students === 0) return { text: 'No students in your classes', tone: 'muted' };
  if (s.released === s.students) return { text: 'Released to students', tone: 'primary' };
  if (s.submitted + s.released === s.students) return { text: 'Sent for release', tone: 'primary' };
  const entered = s.draft + s.submitted + s.released;
  if (entered === 0) return { text: 'Not started', tone: 'muted' };
  return { text: `${entered} of ${s.students} entered`, tone: 'amber' };
}

export default function MarksList() {
  const insets = useSafeAreaInsets();
  const list = useMarksList();

  return (
    <View style={styles.flex}>
      <BackHeader title="Marks" />
      <ScrollView
        contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + spacing.xl }]}
        refreshControl={
          <RefreshControl
            refreshing={list.isRefetching}
            onRefresh={() => void list.refetch()}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
            tintColor={colors.primary}
          />
        }
      >
        <AppText variant="small" tone="muted">
          Enter marks for your classes. They stay with you until you send them; the college office then releases them to students.
        </AppText>
        {list.isPending ? (
          <Loading />
        ) : list.isError ? (
          <LoadError error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data.subjects.length === 0 ? (
          <AppText tone="muted">You have no subjects this semester.</AppText>
        ) : (
          list.data.subjects.map((s) => {
            const p = progress(s);
            return (
              <Pressable
                key={s.subjectId}
                onPress={() => router.push({ pathname: '/teacher/marks/[id]', params: { id: s.subjectId } })}
                accessibilityRole="button"
                accessibilityLabel={`${s.name}, ${s.code}. ${p.text}`}
                style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              >
                <View style={styles.cardText}>
                  <AppText variant="heading">{s.name}</AppText>
                  <AppText variant="small" tone="muted">
                    {s.code}, {s.students} students
                  </AppText>
                </View>
                <AppText variant="label" tone={p.tone}>
                  {p.text}
                </AppText>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingHorizontal: spacing.page, gap: spacing.m, paddingTop: spacing.s },
  card: { borderWidth: borders.width, borderColor: colors.surface, borderRadius: radii.card, padding: spacing.l, gap: spacing.s },
  cardText: { gap: spacing.xs },
  pressed: { backgroundColor: colors.surface },
});
