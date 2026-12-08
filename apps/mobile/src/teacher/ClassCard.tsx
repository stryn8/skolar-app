// One class on the teacher's day: time, subject, section and room, and where attendance stands.
import { periodTimes, type ClassSession } from '@skolar/shared';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { formatWhen, periodLabel } from '@/lib/format';
import { usePendingSync } from '@/offline/sync';
import { borders, colors, radii, spacing, touchTarget } from '@/theme';
import { AppText } from '@/ui';

type Tone = 'primary' | 'red' | 'amber' | 'muted';

/** What the teacher needs to know about the class at a glance. */
export function classState(s: ClassSession, today: string): { text: string; tone: Tone } {
  if (s.status === 'Cancelled') return { text: 'Cancelled', tone: 'red' };
  if (s.status === 'Rescheduled') return { text: s.movedTo ? `Moved to ${formatWhen(s.movedTo.date, s.movedTo.period, s.periods)}` : 'Moved', tone: 'muted' };
  if (s.attendance) return { text: `Present ${s.attendance.present} of ${s.attendance.marked}`, tone: 'primary' };
  if (s.date > today) return { text: 'Later', tone: 'muted' };
  return { text: 'Attendance not taken', tone: 'amber' };
}

/** Attendance can be opened for today's and earlier classes that took place or will. */
export const canOpenSheet = (s: ClassSession, today: string) => s.status !== 'Cancelled' && s.status !== 'Rescheduled' && s.date <= today;

/** Cancel, move and room change are for classes that have not been held. */
export const canChange = (s: ClassSession, today: string) =>
  (s.status === 'Scheduled' || s.status === 'Extra') && s.attendance === null && s.date >= today;

export function ClassCard({ session, today, onOpen, onChange }: { session: ClassSession; today: string; onOpen: () => void; onChange: () => void }) {
  const pending = usePendingSync(session.sessionId);
  const state = classState(session, today);
  const open = canOpenSheet(session, today);
  const change = canChange(session, today);
  const time = periodTimes(session.period, session.periods);
  const gone = session.status === 'Cancelled' || session.status === 'Rescheduled';

  return (
    <Pressable
      onPress={open ? onOpen : undefined}
      disabled={!open}
      accessibilityRole="button"
      accessibilityLabel={`${session.subject.name}, ${session.section.name}, ${periodLabel(session.period, session.periods)}, ${session.room}. ${state.text}.${pending ? ' Pending sync.' : ''}`}
      accessibilityHint={open ? 'Opens the attendance sheet' : undefined}
      style={({ pressed }) => [styles.card, gone && styles.gone, pressed && styles.pressed]}
    >
      <View style={styles.top}>
        <AppText variant="small" tone="muted">
          {periodLabel(session.period, session.periods)}
          {time ? `, ${time}` : ''}
        </AppText>
        {session.status === 'Extra' ? <Tag text="Extra class" /> : null}
      </View>

      <AppText variant="subtitle" style={gone && styles.struck}>
        {session.subject.name}
      </AppText>
      <AppText variant="bodyLight">
        {session.section.name}, {session.room}
      </AppText>
      {session.movedFrom ? (
        <AppText variant="caption" tone="muted">
          Moved from {formatWhen(session.movedFrom.date, session.movedFrom.period, session.periods)}
        </AppText>
      ) : null}

      <View style={styles.bottom}>
        <View style={styles.state}>
          <AppText variant="label" tone={state.tone}>
            {state.text}
          </AppText>
          {pending ? <Tag text="Pending sync" tone="amber" /> : null}
        </View>
        <View style={styles.actions}>
          <Pressable
            onPress={() => router.push({ pathname: '/teacher/syllabus/[id]', params: { id: session.subject.subjectId } })}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`${session.subject.name} syllabus`}
            style={({ pressed }) => [styles.change, pressed && styles.pressed]}
          >
            <AppText variant="label" tone="muted">
              Syllabus
            </AppText>
          </Pressable>
        {change ? (
          <Pressable
            onPress={onChange}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Change ${session.subject.name}`}
            style={({ pressed }) => [styles.change, pressed && styles.pressed]}
          >
            <AppText variant="label" tone="primary">
              Change
            </AppText>
          </Pressable>
        ) : null}
        </View>
      </View>
    </Pressable>
  );
}

function Tag({ text, tone = 'muted' }: { text: string; tone?: 'muted' | 'amber' }) {
  return (
    <View style={[styles.tag, tone === 'amber' && styles.tagAmber]}>
      <AppText variant="caption" tone={tone === 'amber' ? 'amber' : 'muted'}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: borders.width, borderColor: colors.surface, borderRadius: radii.panel, padding: spacing.l, gap: 2 },
  gone: { opacity: 0.7 },
  pressed: { backgroundColor: colors.surface },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  struck: { textDecorationLine: 'line-through' },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.s, minHeight: 32 },
  state: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, flexShrink: 1, flexWrap: 'wrap' },
  actions: { flexDirection: 'row', alignItems: 'center' },
  change: { minHeight: 32, minWidth: touchTarget, paddingHorizontal: spacing.s, borderRadius: radii.control, alignItems: 'center', justifyContent: 'center' },
  tag: { borderWidth: 1, borderColor: colors.surface, borderRadius: radii.control, paddingHorizontal: spacing.s, paddingVertical: 1 },
  tagAmber: { borderColor: colors.amber },
});
