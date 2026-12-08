// Week strip (Mon to Fri) for picking the day whose classes to show; arrows move a week.
import { addDaysIso, isoWeekday } from '@skolar/shared';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { formatDay } from '@/lib/format';
import { colors, radii, spacing, touchTarget } from '@/theme';
import { AppText } from './AppText';

const arrow = require('../../assets/icons/back.png');
const NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

export const mondayOf = (iso: string) => addDaysIso(iso, 1 - isoWeekday(iso));

function weekTitle(monday: string, today: string): string {
  if (monday === mondayOf(today)) return 'This week';
  const friday = addDaysIso(monday, 4);
  const [, , d1] = monday.split('-').map(Number);
  return `${d1} to ${formatDay(friday).replace(/^\w+, /, '')}`;
}

export function DateStrip({ selected, today, onSelect }: { selected: string; today: string; onSelect: (iso: string) => void }) {
  const monday = mondayOf(selected);
  const days = NAMES.map((_, i) => addDaysIso(monday, i));
  const moveWeek = (weeks: number) => {
    const target = addDaysIso(monday, 7 * weeks);
    // Land on today when moving back into this week, else on Monday.
    onSelect(mondayOf(today) === target ? today : target);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Arrow label="Previous week" onPress={() => moveWeek(-1)} />
        <AppText variant="label" accessibilityRole="header">
          {weekTitle(monday, today)}
        </AppText>
        <Arrow label="Next week" flip onPress={() => moveWeek(1)} />
      </View>
      <View style={styles.days}>
        {days.map((iso, i) => {
          const isSelected = iso === selected;
          const isToday = iso === today;
          return (
            <Pressable
              key={iso}
              onPress={() => onSelect(iso)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${formatDay(iso)}${isToday ? ', today' : ''}`}
              style={({ pressed }) => [styles.day, isSelected && styles.daySelected, pressed && !isSelected && styles.dayPressed]}
            >
              <AppText variant="caption" style={{ color: isSelected ? colors.background : colors.muted }}>
                {NAMES[i]}
              </AppText>
              <AppText variant="label" style={{ color: isSelected ? colors.background : isToday ? colors.primary : colors.text }}>
                {Number(iso.slice(8, 10))}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Arrow({ label, flip = false, onPress }: { label: string; flip?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.arrow, pressed && styles.dayPressed]}>
      <Image source={arrow} tintColor={colors.text} style={[styles.arrowIcon, flip && { transform: [{ scaleX: -1 }] }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.s },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: touchTarget, height: touchTarget, borderRadius: touchTarget / 2, alignItems: 'center', justifyContent: 'center' },
  arrowIcon: { width: 14, height: 14 },
  days: { flexDirection: 'row', gap: spacing.s },
  day: { flex: 1, alignItems: 'center', paddingVertical: spacing.s, borderRadius: radii.card, borderWidth: 1, borderColor: colors.surface, gap: 2 },
  daySelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayPressed: { backgroundColor: colors.surface },
});
