// Full weekly timetable (phase 7a), one day at a time, so a teacher can find a free slot.
import { isoWeekday, periodTimes, PERIODS, todayInIndia, WORKING_DAYS, type TimetableSlot } from '@skolar/shared';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTimetable } from '@/api/teaching';
import { periodLabel } from '@/lib/format';
import { borders, colors, radii, spacing } from '@/theme';
import { AppText, BackHeader, Chip, LoadError, Loading, toast } from '@/ui';

const DAY_NAMES: Record<number, string> = { 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday' };

type Row = { kind: 'slots'; period: number; slots: TimetableSlot[] } | { kind: 'free'; period: number };

/** P1 to P7; a period inside an earlier multi-period class is not repeated. */
function rowsFor(slots: TimetableSlot[]): Row[] {
  const rows: Row[] = [];
  for (const { period } of PERIODS) {
    const starting = slots.filter((s) => s.period === period);
    const covered = slots.some((s) => s.period < period && s.period + s.periods - 1 >= period);
    if (starting.length > 0) rows.push({ kind: 'slots', period, slots: starting });
    else if (!covered) rows.push({ kind: 'free', period });
  }
  return rows;
}

export default function TimetableScreen() {
  const insets = useSafeAreaInsets();
  const timetable = useTimetable();
  const todayWeekday = isoWeekday(todayInIndia());
  const [weekday, setWeekday] = useState<number>((WORKING_DAYS as readonly number[]).includes(todayWeekday) ? todayWeekday : 1);
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    const result = await timetable.refetch();
    setRefreshing(false);
    if (result.isError && timetable.data) toast('Could not refresh. Showing the last timetable.', { tone: 'error' });
  }

  const slots = (timetable.data?.value.slots ?? []).filter((s) => s.weekday === weekday);

  return (
    <View style={styles.flex}>
      <BackHeader title="Timetable" />
      <ScrollView
        contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + spacing.xxl }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[colors.primary]} progressBackgroundColor={colors.surface} tintColor={colors.primary} />}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
          {WORKING_DAYS.map((d) => (
            <Chip key={d} label={DAY_NAMES[d]?.slice(0, 3) ?? String(d)} accessibilityLabel={DAY_NAMES[d]} selected={d === weekday} onPress={() => setWeekday(d)} />
          ))}
        </ScrollView>
        <AppText variant="small" tone="muted">
          Your classes are outlined in green. Any slot can be used for a move or an extra class.
        </AppText>

        {timetable.isPending ? (
          <Loading message="Loading the timetable…" />
        ) : timetable.isError && !timetable.data ? (
          <LoadError error={timetable.error} onRetry={() => void timetable.refetch()} />
        ) : (
          <View style={styles.list}>
            {rowsFor(slots).map((row) => (
              <View key={row.period} style={styles.row}>
                <View style={styles.when}>
                  <AppText variant="label">P{row.period}</AppText>
                  <AppText variant="caption" tone="muted">
                    {PERIODS.find((p) => p.period === row.period)?.start}
                  </AppText>
                </View>
                <View style={styles.slots}>
                  {row.kind === 'free' ? (
                    <View style={[styles.slot, styles.free]}>
                      <AppText tone="muted">Free</AppText>
                    </View>
                  ) : (
                    row.slots.map((s) => <SlotCard key={s.slotId} slot={s} />)
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function SlotCard({ slot }: { slot: TimetableSlot }) {
  const time = periodTimes(slot.period, slot.periods);
  return (
    <View
      style={[styles.slot, slot.mine && styles.mine]}
      accessible
      accessibilityLabel={`${slot.subject.name}, ${slot.section.name}, ${slot.room}, ${slot.teacher.name}${slot.mine ? ', your class' : ''}`}
    >
      <AppText variant="label">{slot.subject.name}</AppText>
      <AppText variant="small" tone="muted">
        {slot.section.name}, {slot.room}
      </AppText>
      <AppText variant="caption" tone={slot.mine ? 'primary' : 'muted'}>
        {slot.mine ? 'You' : slot.teacher.name}
        {slot.periods > 1 ? `, ${periodLabel(slot.period, slot.periods).toLowerCase()}${time ? ` (${time})` : ''}` : ''}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingHorizontal: spacing.page, gap: spacing.l, paddingTop: spacing.s },
  days: { gap: spacing.s },
  list: { gap: spacing.m },
  row: { flexDirection: 'row', gap: spacing.m },
  when: { width: 44, paddingTop: spacing.m },
  slots: { flex: 1, gap: spacing.s },
  slot: { borderWidth: borders.width, borderColor: colors.surface, borderRadius: radii.card, padding: spacing.m, gap: 2 },
  mine: { borderColor: colors.primary },
  free: { borderStyle: 'dashed' },
});
