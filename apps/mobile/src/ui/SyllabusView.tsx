// One subject's syllabus, the same for students and teachers: modules with topics for theory,
// a numbered list of experiments for labs, milestones for seminar and project.
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSyllabus } from '@/api/academics';
import { borders, colors, radii, spacing } from '@/theme';
import { AppText } from './AppText';
import { BackHeader } from './BackHeader';
import { LoadError, Loading } from './LoadState';
import { OfflineNote } from './OfflineNote';

const TYPE_WORDS = { theory: 'Theory', lab: 'Lab (sessional)', seminar: 'Seminar', project: 'Project' } as const;

export function SyllabusView({ subjectId }: { subjectId: string }) {
  const insets = useSafeAreaInsets();
  const syllabus = useSyllabus(subjectId);
  const [refreshing, setRefreshing] = useState(false);
  const data = syllabus.data?.value;
  const theory = data?.subject.type === 'theory';
  let n = 0;

  return (
    <View style={styles.flex}>
      <BackHeader title={data?.subject.name ?? 'Syllabus'} />
      <ScrollView
        contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + spacing.xxl }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await syllabus.refetch();
              setRefreshing(false);
            }}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
            tintColor={colors.primary}
          />
        }
      >
        {syllabus.isPending ? (
          <Loading />
        ) : syllabus.isError && !data ? (
          <LoadError error={syllabus.error} onRetry={() => void syllabus.refetch()} />
        ) : data ? (
          <>
            <AppText variant="small" tone="muted">
              {data.subject.code}, {TYPE_WORDS[data.subject.type]}
            </AppText>
            <OfflineNote since={syllabus.data?.offlineSince} what="syllabus" />
            {data.modules.length === 0 ? <AppText tone="muted">The syllabus has not been added yet.</AppText> : null}
            {data.modules.map((m) => (
              <View key={m.module} style={styles.panel}>
                {theory ? (
                  <AppText variant="heading" accessibilityRole="header">
                    Module {m.module}
                  </AppText>
                ) : null}
                {m.items.map((item) => {
                  n += 1;
                  return (
                    <View key={item.itemId} style={styles.row}>
                      <AppText variant="label" tone="primary" style={styles.num}>
                        {theory ? '' : `${n}`}
                      </AppText>
                      <AppText variant="bodyLight" style={styles.topic}>
                        {item.topic}
                      </AppText>
                    </View>
                  );
                })}
              </View>
            ))}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingHorizontal: spacing.page, gap: spacing.l, paddingTop: spacing.s },
  panel: { borderWidth: borders.width, borderColor: colors.surface, borderRadius: radii.panel, padding: spacing.l, gap: spacing.s },
  row: { flexDirection: 'row', gap: spacing.s, alignItems: 'baseline' },
  num: { minWidth: 20 },
  topic: { flex: 1 },
});
