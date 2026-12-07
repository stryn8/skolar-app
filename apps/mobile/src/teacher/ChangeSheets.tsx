// Class changes (phase 7b): cancel, move, change room and add an extra class. No approval is
// needed and clashes are allowed; the sheet says when a slot already holds a class.
import { addDaysIso, fitsInDay, isoWeekday, LAST_PERIOD, PERIODS, WORKING_DAYS, type ClassSession, type TimetableResponse } from '@skolar/shared';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useClassChange, useTimetable, type ClassChange } from '@/api/teaching';
import { ApiError, NetworkError } from '@/lib/api';
import { formatWhen, periodLabel, shortDay } from '@/lib/format';
import { spacing } from '@/theme';
import { AppText, Button, ChoiceRow, Sheet, toast } from '@/ui';

export type ChangeMode = 'menu' | 'cancel' | 'move' | 'room';

function errorText(err: unknown): string {
  if (err instanceof NetworkError) return 'You are offline. Class changes need a connection.';
  if (err instanceof ApiError) return err.message;
  return 'Could not save the change. Try again.';
}

/** The next two weeks of working days, from today. */
function upcomingDays(today: string): string[] {
  const days: string[] = [];
  for (let i = 0; days.length < 10 && i < 21; i++) {
    const d = addDaysIso(today, i);
    if ((WORKING_DAYS as readonly number[]).includes(isoWeekday(d))) days.push(d);
  }
  return days;
}

/** Classes from the weekly timetable that sit in the chosen slot (for the clash note). */
function clashes(timetable: TimetableResponse | undefined, date: string, period: number, periods: number, except?: ClassSession): string[] {
  if (!timetable) return [];
  const weekday = isoWeekday(date);
  const last = period + periods - 1;
  return timetable.slots
    .filter((s) => s.weekday === weekday && s.period <= last && s.period + s.periods - 1 >= period)
    .filter((s) => !(except && s.subject.subjectId === except.subject.subjectId && s.section.sectionId === except.section.sectionId && date === except.date))
    .map((s) => `${s.subject.name} (${s.section.name})`);
}

function useRunChange(onDone: () => void) {
  const change = useClassChange();
  const run = (input: ClassChange, done: string) =>
    change.mutate(input, {
      onSuccess: () => {
        toast(done, { tone: 'success' });
        onDone();
      },
      onError: (err) => toast(errorText(err), { tone: 'error' }),
    });
  return { run, busy: change.isPending };
}

function SlotPicker(props: {
  today: string;
  periods: number;
  date: string;
  period: number;
  room: string;
  rooms: string[];
  onDate: (d: string) => void;
  onPeriod: (p: number) => void;
  onRoom: (r: string) => void;
}) {
  return (
    <>
      <ChoiceRow label="Date" value={props.date} onChange={props.onDate} options={upcomingDays(props.today).map((d) => ({ value: d, label: d === props.today ? 'Today' : shortDay(d) }))} />
      <ChoiceRow
        label={props.periods > 1 ? `Starts at period (${props.periods} periods)` : 'Period'}
        value={props.period}
        onChange={props.onPeriod}
        options={PERIODS.map((p) => ({ value: p.period, label: `P${p.period}`, disabled: !fitsInDay(p.period, props.periods), a11y: `Period ${p.period}, ${p.start}` }))}
      />
      <ChoiceRow label="Room" value={props.room} onChange={props.onRoom} options={props.rooms.map((r) => ({ value: r, label: r }))} />
    </>
  );
}

function ClashNote({ names }: { names: string[] }) {
  if (names.length === 0) return null;
  return (
    <AppText variant="small" tone="amber">
      {names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]} {names.length > 1 ? 'are' : 'is'} in this slot. You can still pick it.
    </AppText>
  );
}

/** Menu, then one of: cancel, move, change room. */
export function ChangeClassSheet({ session, today, mode, onMode, onClose }: { session: ClassSession | null; today: string; mode: ChangeMode; onMode: (m: ChangeMode) => void; onClose: () => void }) {
  const timetable = useTimetable().data?.value;
  const { run, busy } = useRunChange(onClose);
  const [date, setDate] = useState(today);
  const [period, setPeriod] = useState(1);
  const [room, setRoom] = useState('');

  useEffect(() => {
    if (!session) return;
    setDate(session.date >= today ? session.date : today);
    setPeriod(session.period);
    setRoom(session.room);
  }, [session, today, mode]);

  if (!session) return null;
  const rooms = timetable?.rooms.length ? timetable.rooms : [session.room];
  const when = formatWhen(session.date, session.period, session.periods);

  if (mode === 'menu') {
    return (
      <Sheet visible title={`${session.subject.name}, ${session.section.name}`} onClose={onClose}>
        <AppText variant="small" tone="muted">
          {when}, {session.room}
        </AppText>
        <View style={styles.actions}>
          <Button variant="secondary" label="Change room" onPress={() => onMode('room')} />
          <Button variant="secondary" label="Move class" onPress={() => onMode('move')} />
          <Button variant="secondary" label="Cancel class" onPress={() => onMode('cancel')} />
        </View>
      </Sheet>
    );
  }

  if (mode === 'cancel') {
    return (
      <Sheet visible title="Cancel this class?" onClose={onClose}>
        <AppText>
          {session.subject.name} on {when} will be cancelled and left out of attendance. Students of {session.section.name} will be told.
        </AppText>
        <View style={styles.actions}>
          <Button variant="danger" label="Cancel class" loading={busy} onPress={() => run({ kind: 'cancel', sessionId: session.sessionId }, 'Class cancelled. Students were told.')} />
          <Button variant="secondary" label="Keep class" onPress={onClose} />
        </View>
      </Sheet>
    );
  }

  if (mode === 'room') {
    return (
      <Sheet visible title="Change room" onClose={onClose}>
        <AppText variant="small" tone="muted">
          {session.subject.name}, {when}
        </AppText>
        <ChoiceRow label="Room" value={room} onChange={setRoom} options={rooms.map((r) => ({ value: r, label: r }))} />
        <Button
          label="Change room"
          loading={busy}
          disabled={room === session.room}
          onPress={() => run({ kind: 'room', sessionId: session.sessionId, room }, `Room changed to ${room}. Students were told.`)}
        />
      </Sheet>
    );
  }

  const clash = clashes(timetable, date, period, session.periods, session);
  const same = date === session.date && period === session.period;
  return (
    <Sheet visible title="Move class" onClose={onClose}>
      <AppText variant="small" tone="muted">
        {session.subject.name}, now {when}
      </AppText>
      <SlotPicker today={today} periods={session.periods} date={date} period={period} room={room} rooms={rooms} onDate={setDate} onPeriod={setPeriod} onRoom={setRoom} />
      <ClashNote names={clash} />
      <Button
        label="Move class"
        loading={busy}
        disabled={same || !fitsInDay(period, session.periods)}
        onPress={() => run({ kind: 'reschedule', sessionId: session.sessionId, body: { date, period, room } }, `Moved to ${formatWhen(date, period, session.periods)}. Students were told.`)}
      />
    </Sheet>
  );
}

export function ExtraClassSheet({ visible, today, initialDate, onClose }: { visible: boolean; today: string; initialDate: string; onClose: () => void }) {
  const timetable = useTimetable();
  const classes = timetable.data?.value.myClasses ?? [];
  const { run, busy } = useRunChange(onClose);
  const [pick, setPick] = useState<string | null>(null);
  const [date, setDate] = useState(today);
  const [period, setPeriod] = useState(1);
  const [room, setRoom] = useState('');
  const chosen = classes.find((c) => `${c.subject.subjectId}:${c.section.sectionId}` === pick) ?? classes[0];

  useEffect(() => {
    if (!visible) return;
    setDate(initialDate >= today ? initialDate : today);
    setPick(null);
  }, [visible, initialDate, today]);
  useEffect(() => {
    if (!chosen) return;
    setRoom(chosen.room);
    setPeriod((p) => (fitsInDay(p, chosen.periods) ? p : LAST_PERIOD - chosen.periods + 1));
  }, [chosen]);

  if (!visible) return null;
  const rooms = timetable.data?.value.rooms ?? [];
  return (
    <Sheet visible title="Add an extra class" onClose={onClose}>
      {timetable.isPending ? (
        <AppText tone="muted">Loading your classes…</AppText>
      ) : !chosen ? (
        <AppText tone="muted">{timetable.isError ? errorText(timetable.error) : 'You have no classes in the timetable.'}</AppText>
      ) : (
        <>
          <ChoiceRow
            label="Class"
            value={`${chosen.subject.subjectId}:${chosen.section.sectionId}`}
            onChange={setPick}
            options={classes.map((c) => ({ value: `${c.subject.subjectId}:${c.section.sectionId}`, label: `${c.subject.name}, ${c.section.name}` }))}
          />
          <SlotPicker today={today} periods={chosen.periods} date={date} period={period} room={room} rooms={rooms} onDate={setDate} onPeriod={setPeriod} onRoom={setRoom} />
          <ClashNote names={clashes(timetable.data?.value, date, period, chosen.periods)} />
          <AppText variant="small" tone="muted">
            {periodLabel(period, chosen.periods)}. Students of {chosen.section.name} will be told.
          </AppText>
          <Button
            label="Add extra class"
            loading={busy}
            disabled={!fitsInDay(period, chosen.periods)}
            onPress={() =>
              run(
                { kind: 'extra', body: { subjectId: chosen.subject.subjectId, sectionId: chosen.section.sectionId, date, period, room } },
                `Extra class added for ${formatWhen(date, period, chosen.periods)}.`,
              )
            }
          />
        </>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.m },
});
