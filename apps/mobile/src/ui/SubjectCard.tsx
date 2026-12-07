import type { SubjectAttendance } from '@skolar/shared';
import { Pressable, StyleSheet, View } from 'react-native';
import { eligibilityNote, formatPercent, plural } from '@/lib/format';
import { borders, colors, radii, spacing } from '@/theme';
import { AppText } from './AppText';
import { Ring } from './Ring';

/**
 * One subject (port spec): name, A/T, skip advice and the subject's own ring.
 * Amber and red subjects also say what the zone means for the exam (T12).
 */
export function SubjectCard({ subject, ringSize, onPress }: { subject: SubjectAttendance; ringSize: number; onPress: () => void }) {
  const note = eligibilityNote(subject);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${subject.name}, ${subject.attended} of ${subject.total} classes, ${formatPercent(subject.percent)}. ${advice(subject)}. ${note ?? ''} Opens class list.`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <AppText variant="subtitle" numberOfLines={2}>
          {subject.name}
        </AppText>
        <AppText variant="bodyLight">
          Total attendance <AppText>{subject.total === 0 ? 'none yet' : `${subject.attended}/${subject.total}`}</AppText>
        </AppText>
        <Advice subject={subject} />
        {note ? (
          <AppText variant="label" tone={subject.eligibility === 'notEligible' ? 'red' : 'amber'}>
            {note}
          </AppText>
        ) : null}
      </View>
      <Ring percent={subject.percent} zone={subject.zone} size={ringSize} stroke={5} />
    </Pressable>
  );
}

function advice(subject: SubjectAttendance): string {
  const { skip } = subject;
  if (skip.kind === 'noClasses') return 'No classes yet';
  return skip.kind === 'canSkip' ? `Can skip ${plural(skip.classes, 'class')}` : `Need to attend ${plural(skip.classes, 'class')}`;
}

export function Advice({ subject }: { subject: SubjectAttendance }) {
  const { skip } = subject;
  if (skip.kind === 'noClasses') return <AppText variant="bodyLight" tone="muted">No classes yet</AppText>;
  const can = skip.kind === 'canSkip';
  return (
    <AppText variant="bodyLight">
      {can ? 'Can skip ' : 'Need to attend '}
      <AppText variant="label" style={[styles.count, { color: can ? colors.primary : subject.zone === 'amber' ? colors.amber : colors.red }]}>
        {skip.classes}
      </AppText>
      {skip.classes === 1 ? ' class' : ' classes'}
    </AppText>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.l,
    borderWidth: borders.width,
    borderColor: colors.surface,
    borderRadius: radii.panel,
    padding: spacing.l,
  },
  pressed: { backgroundColor: colors.surface },
  text: { flex: 1, gap: spacing.xs },
  // Same size as the sentence around it, one weight up, so the number stands out.
  count: { fontSize: 16 },
});
