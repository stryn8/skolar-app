// One month of a subject's classes, laid out like the phone's calendar. Class days are filled circles.
import type { SubjectSession } from '@skolar/shared';
import { Image, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { buildMonth, monthCount, monthTitle, type CalendarDay, type DayMark, type MonthIndex } from '@/lib/calendar';
import { formatDay } from '@/lib/format';
import { colors, fonts, spacing, touchTarget } from '@/theme';
import { AppText } from './AppText';

const arrowIcon = require('../../assets/icons/back.png');
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CELL = 44;
const DOT = 34;

const MARK_TEXT: Record<DayMark, string> = {
  present: 'Present',
  absent: 'Absent',
  mixed: 'Present and absent',
  unmarked: 'Not marked yet',
  notCounted: 'Cancelled or moved',
  none: 'No class',
};

interface Props {
  month: MonthIndex;
  sessions: SubjectSession[];
  today: string;
  canGoBack: boolean;
  canGoForward: boolean;
  onMonthChange: (month: MonthIndex) => void;
  selected: string | null;
  onSelect: (iso: string) => void;
}

export function MonthCalendar({ month, sessions, today, canGoBack, canGoForward, onMonthChange, selected, onSelect }: Props) {
  const weeks = buildMonth(month, sessions, today);
  const count = monthCount(month, sessions);
  const title = monthTitle(month);

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Arrow direction="back" enabled={canGoBack} label="Previous month" onPress={() => onMonthChange(month - 1)} />
        <View style={styles.titleBlock}>
          <AppText variant="label" accessibilityRole="header">
            {title}
          </AppText>
          <AppText variant="caption" tone="muted">
            {count.total === 0 ? 'No classes counted' : `${count.attended} of ${count.total} attended`}
          </AppText>
        </View>
        <Arrow direction="forward" enabled={canGoForward} label="Next month" onPress={() => onMonthChange(month + 1)} />
      </View>

      <View>
        <View style={styles.week}>
          {WEEKDAYS.map((d) => (
            <AppText key={d} variant="caption" tone="muted" style={styles.weekday}>
              {d}
            </AppText>
          ))}
        </View>
        {weeks.map((week, w) => (
          <View key={w} style={styles.week}>
            {week.map((day, i) =>
              day ? <Day key={day.iso} day={day} selected={day.iso === selected} onSelect={onSelect} /> : <View key={i} style={styles.cell} />,
            )}
          </View>
        ))}
      </View>

      <Legend />
    </View>
  );
}

function Day({ day, selected, onSelect }: { day: CalendarDay; selected: boolean; onSelect: (iso: string) => void }) {
  const hasClass = day.mark !== 'none';
  return (
    <Pressable
      onPress={() => onSelect(day.iso)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${formatDay(day.iso)}${day.isToday ? ', today' : ''}: ${MARK_TEXT[day.mark]}`}
      style={styles.cell}
    >
      <View style={[styles.ring, selected && styles.ringSelected]}>
        <View style={[styles.dot, dotStyle(day.mark)]}>
          {day.mark === 'mixed' ? (
            <View style={[StyleSheet.absoluteFill, styles.split]}>
              <View style={[styles.half, { backgroundColor: colors.primary }]} />
              <View style={[styles.half, { backgroundColor: colors.red }]} />
            </View>
          ) : null}
          <AppText
            variant="label"
            style={{ color: textColor(day.mark, day.isToday), fontFamily: hasClass || day.isToday ? fonts.md : fonts.m }}
          >
            {day.day}
          </AppText>
        </View>
      </View>
      {day.isToday ? <View style={styles.todayMark} /> : null}
    </Pressable>
  );
}

function dotStyle(mark: DayMark): ViewStyle {
  switch (mark) {
    case 'present':
      return { backgroundColor: colors.primary };
    case 'absent':
      return { backgroundColor: colors.red };
    case 'unmarked':
      return { backgroundColor: colors.surface };
    case 'notCounted':
      return { borderWidth: 1.5, borderColor: colors.muted };
    case 'mixed':
      return { overflow: 'hidden' };
    case 'none':
      return {};
  }
}

function textColor(mark: DayMark, isToday: boolean): string {
  switch (mark) {
    case 'present':
      return colors.background;
    case 'absent':
    case 'mixed':
    case 'unmarked':
      return colors.text;
    case 'notCounted':
      return colors.muted;
    case 'none':
      return isToday ? colors.primary : colors.muted;
  }
}

function Arrow({ direction, enabled, label, onPress }: { direction: 'back' | 'forward'; enabled: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      style={({ pressed }) => [styles.arrow, pressed && styles.arrowPressed, !enabled && styles.arrowOff]}
    >
      <Image source={arrowIcon} tintColor={colors.text} style={[styles.arrowIcon, direction === 'forward' && styles.flip]} />
    </Pressable>
  );
}

function Legend() {
  const items: [DayMark, string][] = [
    ['present', 'Present'],
    ['absent', 'Absent'],
    ['notCounted', 'Cancelled or moved'],
  ];
  return (
    <View style={styles.legend}>
      {items.map(([mark, label]) => (
        <View key={mark} style={styles.legendItem}>
          <View style={[styles.swatch, dotStyle(mark)]} />
          <AppText variant="caption" tone="muted">
            {label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.m },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleBlock: { alignItems: 'center' },
  arrow: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: touchTarget / 2 },
  arrowPressed: { backgroundColor: colors.surface },
  arrowOff: { opacity: 0.25 },
  arrowIcon: { width: 14, height: 14 },
  flip: { transform: [{ scaleX: -1 }] },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', paddingBottom: spacing.xs },
  cell: { flex: 1, height: CELL + 4, alignItems: 'center', justifyContent: 'center' },
  ring: { width: DOT + 8, height: DOT + 8, borderRadius: (DOT + 8) / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  ringSelected: { borderColor: colors.text },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, alignItems: 'center', justifyContent: 'center' },
  split: { flexDirection: 'row' },
  half: { flex: 1 },
  todayMark: { position: 'absolute', bottom: 0, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.primary },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: spacing.l, rowGap: spacing.s },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.s - 2 },
  swatch: { width: 12, height: 12, borderRadius: 6 },
});
