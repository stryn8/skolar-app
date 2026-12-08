// Attendance sheet (phase 7c, 7d). Starts all green; double tap = absent, single tap = peek card,
// long press = student info. Every tap is kept on the phone at once; Save queues one batch with
// an idempotency key, and the sync manager uploads it when there is a connection.
import { periodTimes, type SheetStudent } from '@skolar/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ImpactFeedbackStyle, impactAsync, selectionAsync } from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { teachingKeys, useSheet } from '@/api/teaching';
import { formatDay, periodLabel } from '@/lib/format';
import { discardDrafts, dropFailed, localMarks, queueBatch, setLocalMark, type MarkKind } from '@/offline/outbox';
import { requestSync, syncKey, useSync } from '@/offline/sync';
import { StudentRow } from '@/teacher/StudentRow';
import { borders, colors, radii, spacing, zoneColors } from '@/theme';
import { AppText, BackHeader, Button, Chip, LoadError, Loading, Ring, Sheet, toast, useToastLift } from '@/ui';

type Tab = MarkKind;

const TEXT: Record<Tab, { good: string; bad: string; counter: string; save: string; hint: string }> = {
  attendance: { good: 'Present', bad: 'Absent', counter: 'Present', save: 'Save attendance', hint: 'Double tap a student to mark absent. Tap for attendance so far. Hold for student info.' },
  lab: { good: 'Submitted', bad: 'Not submitted', counter: 'Submitted', save: 'Save lab records', hint: 'Double tap a student whose lab record is not submitted.' },
};

export default function AttendanceSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const sheet = useSheet(id);
  const local = useQuery({ queryKey: [...teachingKeys.sheet(id), 'local'], queryFn: () => localMarks(id) });
  const [tab, setTab] = useState<Tab>('attendance');
  const [peek, setPeek] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const waiting = useSync((s) => s.waiting[syncKey(id, tab)] ?? 0);
  const failed = useSync((s) => s.failed[syncKey(id, tab)]);
  const [barHeight, setBarHeight] = useState(0);
  useToastLift(Math.max(0, barHeight - insets.bottom));

  const data = sheet.data?.value;
  const students = useMemo(() => data?.students ?? [], [data]);
  const mine = useMemo(() => (local.data ?? []).filter((m) => m.kind === tab), [local.data, tab]);

  /** Phone value first, then the server's, then the starting value (everyone green). */
  const valueOf = useCallback(
    (s: SheetStudent): boolean => {
      const l = mine.find((m) => m.studentId === s.studentId);
      if (l) return tab === 'attendance' ? l.value === 'Present' : l.value === 'true';
      if (tab === 'attendance') return s.mark !== 'Absent';
      return s.labSubmitted !== false;
    },
    [mine, tab],
  );

  const refreshLocal = () => client.invalidateQueries({ queryKey: [...teachingKeys.sheet(id), 'local'] });

  const setValue = useCallback(
    async (studentId: string, good: boolean) => {
      const value = tab === 'attendance' ? (good ? 'Present' : 'Absent') : String(good);
      // Show it at once, then keep it on the phone.
      client.setQueryData([...teachingKeys.sheet(id), 'local'], (rows: typeof local.data) => [
        ...(rows ?? []).filter((r) => !(r.studentId === studentId && r.kind === tab)),
        { studentId, kind: tab, value, state: 'draft' as const },
      ]);
      await setLocalMark(id, studentId, tab, value);
    },
    [client, id, tab],
  );

  const onToggle = useCallback(
    (studentId: string) => {
      const s = students.find((x) => x.studentId === studentId);
      if (!s) return;
      const next = !valueOf(s);
      void impactAsync(next ? ImpactFeedbackStyle.Light : ImpactFeedbackStyle.Medium);
      void setValue(studentId, next);
      const t = TEXT[tab];
      toast(`${s.name}: ${next ? t.good : t.bad}`, { action: { label: 'Undo', onPress: () => void setValue(studentId, !next) } });
    },
    [students, valueOf, setValue, tab],
  );
  const onPeek = useCallback((studentId: string) => setPeek(studentId), []);
  const onInfo = useCallback((studentId: string) => {
    void selectionAsync();
    setInfo(studentId);
  }, []);

  if (sheet.isPending) {
    return (
      <View style={styles.flex}>
        <BackHeader title="Attendance" />
        <Loading message="Loading the student list…" />
      </View>
    );
  }
  if (!data) {
    return (
      <View style={styles.flex}>
        <BackHeader title="Attendance" />
        <View style={styles.page}>
          <LoadError error={sheet.error} onRetry={() => void sheet.refetch()} />
        </View>
      </View>
    );
  }

  const session = data.session;
  const isLab = session.subject.type === 'lab';
  const t = TEXT[tab];
  const good = students.filter(valueOf).length;
  const hasDrafts = mine.some((m) => m.state === 'draft');
  const queued = mine.some((m) => m.state === 'queued');
  // An untaken class needs one Save even with no taps (everyone present).
  const neverSaved = tab === 'attendance' ? session.attendance === null : students.some((s) => s.labSubmitted === null);
  const needsSave = hasDrafts || (neverSaved && !queued);
  const labClosed = tab === 'lab' && !data.labRecordsOpen;
  const time = periodTimes(session.period, session.periods);

  async function save() {
    setSaving(true);
    try {
      await queueBatch(
        id,
        tab,
        students.map((s) => ({ studentId: s.studentId, value: tab === 'attendance' ? (valueOf(s) ? 'Present' : 'Absent') : String(valueOf(s)) })),
      );
      await refreshLocal();
      await requestSync();
      const left = useSync.getState().waiting[syncKey(id, tab)] ?? 0;
      toast(left > 0 ? 'Saved on this phone. It will upload when you are back online.' : tab === 'attendance' ? 'Attendance saved.' : 'Lab records saved.', {
        tone: left > 0 ? 'neutral' : 'success',
      });
    } finally {
      setSaving(false);
    }
  }

  const peekStudent = students.find((s) => s.studentId === peek) ?? null;
  const infoStudent = students.find((s) => s.studentId === info) ?? null;

  return (
    <View style={styles.flex}>
      <BackHeader title={session.subject.name} />
      <FlatList
        data={labClosed ? [] : students}
        keyExtractor={(s) => s.studentId}
        contentContainerStyle={[styles.page, { paddingBottom: spacing.xxl }]}
        ItemSeparatorComponent={Gap}
        renderItem={({ item }) => (
          <StudentRow
            studentId={item.studentId}
            name={item.name}
            regNo={item.regNo}
            good={valueOf(item)}
            goodText={t.good}
            badText={t.bad}
            onToggle={onToggle}
            onPeek={onPeek}
            onInfo={onInfo}
          />
        )}
        ListHeaderComponent={
          <View style={styles.head}>
            <AppText variant="small" tone="muted">
              {session.section.name}, {session.room}. {formatDay(session.date)}, {periodLabel(session.period, session.periods).toLowerCase()}
              {time ? ` (${time})` : ''}
            </AppText>
            {isLab ? (
              <View style={styles.tabs} accessibilityRole="tablist">
                <Chip label="Attendance" selected={tab === 'attendance'} onPress={() => setTab('attendance')} />
                <Chip label="Submissions" selected={tab === 'lab'} onPress={() => setTab('lab')} />
              </View>
            ) : null}
            {labClosed ? (
              <AppText tone="muted">{data.labRecordsNote ?? 'Lab records are not open for this class.'}</AppText>
            ) : (
              <>
                <View style={styles.counter} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${t.counter} ${good} of ${students.length}`}>
                  <AppText variant="display" tone="primary">
                    {good}
                  </AppText>
                  <AppText variant="bodyLight">
                    of {students.length} {t.counter.toLowerCase()}
                  </AppText>
                </View>
                <AppText variant="small" tone="muted">
                  {t.hint}
                </AppText>
              </>
            )}
            {sheet.data?.offlineSince ? (
              <AppText variant="small" tone="amber">
                Offline. You can still mark and save; it uploads when you are back online.
              </AppText>
            ) : null}
            {failed ? (
              <View style={styles.failed}>
                <AppText variant="small" tone="red">
                  Skolar refused the last save: {failed}
                </AppText>
                <Button variant="link" label="Discard that save" onPress={() => void dropFailed(id, tab).then(refreshLocal).then(() => requestSync())} />
              </View>
            ) : null}
          </View>
        }
      />

      {!labClosed ? (
        <View style={[styles.saveBar, { paddingBottom: insets.bottom + spacing.m }]} onLayout={(e) => setBarHeight(e.nativeEvent.layout.height)}>
          {waiting > 0 && !needsSave ? (
            <AppText variant="small" tone="amber" style={styles.center}>
              Pending sync. Saved on this phone; uploads when online.
            </AppText>
          ) : null}
          <Button label={needsSave ? t.save : 'Saved'} loading={saving} disabled={!needsSave} onPress={() => void save()} />
          {hasDrafts && !neverSaved ? (
            <Button variant="link" label="Discard changes" onPress={() => void discardDrafts(id, tab).then(refreshLocal)} />
          ) : null}
        </View>
      ) : null}

      <Sheet visible={!!peekStudent} title={peekStudent?.name} onClose={() => setPeek(null)}>
        {peekStudent ? <PeekCard student={peekStudent} labOpen={data.labRecordsOpen} labValue={data.labRecordsOpen ? valueOfLab(peekStudent, local.data ?? []) : null} /> : null}
      </Sheet>
      <Sheet visible={!!infoStudent} onClose={() => setInfo(null)}>
        {infoStudent ? <StudentInfo student={infoStudent} /> : null}
      </Sheet>
    </View>
  );
}

function valueOfLab(s: SheetStudent, rows: Array<{ studentId: string; kind: MarkKind; value: string }>): boolean {
  const l = rows.find((r) => r.studentId === s.studentId && r.kind === 'lab');
  return l ? l.value === 'true' : s.labSubmitted !== false;
}

function PeekCard({ student, labOpen, labValue }: { student: SheetStudent; labOpen: boolean; labValue: boolean | null }) {
  const p = student.peek;
  return (
    <View style={styles.peek}>
      <View style={styles.peekTop}>
        <Ring percent={p.percent} zone={p.zone} size={96} stroke={5} />
        <View style={styles.flex}>
          <AppText variant="bodyLight">
            Attended <AppText>{p.attended}</AppText> of <AppText>{p.total}</AppText>
          </AppText>
          <AppText variant="label" style={{ color: p.zone ? zoneColors[p.zone] : colors.muted }}>
            {p.zone === 'green' ? '75% or above' : p.zone === 'amber' ? 'Below 75%: condonation needed' : p.zone === 'red' ? 'Below 65%: not eligible' : 'No classes yet'}
          </AppText>
        </View>
      </View>
      <View style={styles.lastFive}>
        <AppText variant="label" tone="muted">
          Last {p.lastFive.length === 1 ? 'class' : `${p.lastFive.length} classes`}
        </AppText>
        <View style={styles.pills}>
          {p.lastFive.length === 0 ? (
            <AppText tone="muted">None yet</AppText>
          ) : (
            p.lastFive.map((m, i) => (
              <View key={i} style={[styles.pill, { backgroundColor: m === 'Present' ? colors.primary : colors.red }]} accessible accessibilityLabel={m}>
                <AppText variant="label" style={{ color: m === 'Present' ? colors.background : colors.text }}>
                  {m === 'Present' ? 'P' : 'A'}
                </AppText>
              </View>
            ))
          )}
        </View>
      </View>
      {labOpen ? (
        <AppText variant="label" tone={labValue ? 'primary' : 'amber'}>
          Lab record for this class: {labValue ? 'submitted' : 'not submitted'}
        </AppText>
      ) : null}
    </View>
  );
}

function StudentInfo({ student }: { student: SheetStudent }) {
  const letter = student.name.trim().charAt(0).toUpperCase();
  return (
    <View style={styles.info}>
      {/* Photos arrive later as signed URLs; until then, the first letter. */}
      <View style={styles.photo} accessible accessibilityLabel="No photo yet">
        <AppText variant="display" tone="primary">
          {letter}
        </AppText>
      </View>
      <AppText variant="title" style={styles.center}>
        {student.name}
      </AppText>
      <AppText tone="muted">{student.regNo}</AppText>
    </View>
  );
}

function Gap() {
  return <View style={styles.gap} />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingHorizontal: spacing.page },
  head: { gap: spacing.m, paddingBottom: spacing.l },
  tabs: { flexDirection: 'row', gap: spacing.s },
  counter: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.m },
  failed: { gap: spacing.xs },
  gap: { height: spacing.s },
  saveBar: { paddingHorizontal: spacing.page, paddingTop: spacing.m, gap: spacing.s, borderTopWidth: borders.width, borderColor: colors.surface, backgroundColor: colors.background },
  center: { textAlign: 'center' },
  peek: { gap: spacing.l },
  peekTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.l },
  lastFive: { gap: spacing.s },
  pills: { flexDirection: 'row', gap: spacing.s },
  pill: { width: 32, height: 32, borderRadius: radii.control, alignItems: 'center', justifyContent: 'center' },
  info: { alignItems: 'center', gap: spacing.s, paddingBottom: spacing.l },
  photo: { width: 112, height: 112, borderRadius: 56, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
});
