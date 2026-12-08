// Marks sheet for one subject: tap a student to type their marks. Grades are worked out with the
// same shared rules the server uses. Saved marks are Draft; "Send for release" moves them on.
import { gradeForComponents, marksTotal, type MarkComponents, type MarksSheet, type SubjectType } from '@skolar/shared';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMarksSheet, useSaveMarks, useSubmitMarks } from '@/api/marks';
import { plural } from '@/lib/format';
import { borders, colors, radii, spacing } from '@/theme';
import { AppText, BackHeader, Button, Chip, LoadError, Loading, Sheet, TextField, toast } from '@/ui';

type Row = MarksSheet['students'][number];
type Part = MarksSheet['parts'][number];

const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong. Try again.');

export default function MarksSheetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const sheet = useMarksSheet(id);
  const submit = useSubmitMarks(id);
  const [editing, setEditing] = useState<Row | null>(null);
  const [confirm, setConfirm] = useState(false);

  const data = sheet.data;
  const rows = data?.students ?? [];
  const missing = rows.filter((r) => r.state === null).length;
  const drafts = rows.filter((r) => r.state === 'Draft').length;
  const sent = rows.length > 0 && rows.every((r) => r.state === 'Submitted' || r.state === 'Released');

  function open(row: Row) {
    if (row.state === 'Submitted' || row.state === 'Released') {
      toast('These marks were sent for release and cannot be changed here.');
      return;
    }
    setEditing(row);
  }

  function send() {
    submit.mutate(undefined, {
      onSuccess: ({ submitted }) => {
        setConfirm(false);
        toast(`${plural(submitted, 'mark')} sent for release.`);
      },
      onError: (err) => toast(errorText(err), { tone: 'error' }),
    });
  }

  return (
    <View style={styles.flex}>
      <BackHeader title={data?.subject.name ?? 'Marks'} />
      <ScrollView
        contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + spacing.xl }]}
        refreshControl={
          <RefreshControl
            refreshing={sheet.isRefetching}
            onRefresh={() => void sheet.refetch()}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
            tintColor={colors.primary}
          />
        }
      >
        {sheet.isPending ? (
          <Loading />
        ) : sheet.isError || !data ? (
          <LoadError error={sheet.error} onRetry={() => void sheet.refetch()} />
        ) : (
          <>
            <View style={styles.head}>
              <AppText variant="small" tone="muted">
                {data.subject.code}. Out of 100: {data.parts.map((p) => `${p.label} ${p.max}`).join(', ')}.
              </AppText>
              <AppText variant="label" tone={sent ? 'primary' : missing > 0 ? 'amber' : 'default'}>
                {sent
                  ? 'Sent for release. The college office releases them to students.'
                  : missing > 0
                    ? `${rows.length - missing} of ${rows.length} entered. Tap a student to add marks.`
                    : 'All marks entered. Check them, then send them for release.'}
              </AppText>
            </View>

            <View style={styles.list}>
              {rows.map((r) => (
                <StudentMarks key={r.studentId} row={r} onPress={() => open(r)} />
              ))}
            </View>

            {!sent && rows.length > 0 ? (
              <View style={styles.footer}>
                <Button label="Send for release" disabled={missing > 0 || drafts === 0} onPress={() => setConfirm(true)} />
                {missing > 0 ? (
                  <AppText variant="small" tone="muted" style={styles.center}>
                    Enter marks for every student first ({missing} left).
                  </AppText>
                ) : null}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

      {data && editing ? (
        <MarksEditor
          key={editing.studentId}
          subjectId={id}
          type={data.subject.type}
          parts={data.parts}
          row={editing}
          onClose={() => setEditing(null)}
        />
      ) : null}

      <Sheet visible={confirm} title="Send marks for release?" onClose={() => setConfirm(false)}>
        <AppText>
          Marks for {plural(drafts, 'student')} go to the college office. You cannot change them after this. Students see them only once the office releases them.
        </AppText>
        <View style={styles.actions}>
          <Button label="Send for release" loading={submit.isPending} onPress={send} />
          <Button variant="secondary" label="Not yet" onPress={() => setConfirm(false)} />
        </View>
      </Sheet>
    </View>
  );
}

function StudentMarks({ row, onPress }: { row: Row; onPress: () => void }) {
  const result = row.components === null ? 'Not entered' : row.grade === 'Ab' ? 'Absent, Ab' : `${row.total ?? 0}/100, ${row.grade ?? ''}`;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${row.name}, ${row.regNo}. ${result}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowText}>
        <AppText numberOfLines={1}>{row.name}</AppText>
        <AppText variant="small" tone="muted">
          {row.regNo}
        </AppText>
      </View>
      <View style={styles.rowResult}>
        <AppText variant="label" tone={row.components === null ? 'muted' : row.grade === 'F' || row.grade === 'Ab' ? 'red' : 'default'}>
          {result}
        </AppText>
        {row.state && row.state !== 'Draft' ? (
          <AppText variant="caption" tone="primary">
            {row.state === 'Released' ? 'Released' : 'Sent'}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Typed text for each part, from saved marks when there are any. */
function startText(parts: Part[], c: MarkComponents | null): Record<string, string> {
  return Object.fromEntries(parts.map((p) => [p.key, c && !('absent' in c) ? String(c[p.key] ?? '') : '']));
}

function MarksEditor({
  subjectId,
  type,
  parts,
  row,
  onClose,
}: {
  subjectId: string;
  type: SubjectType;
  parts: Part[];
  row: Row;
  onClose: () => void;
}) {
  const save = useSaveMarks(subjectId);
  const [absent, setAbsent] = useState(row.components !== null && 'absent' in row.components);
  const [text, setText] = useState(() => startText(parts, row.components));

  // Each part must be a number from 0 to its maximum (halves allowed).
  const problems = parts.flatMap((p) => {
    const raw = (text[p.key] ?? '').trim();
    if (raw === '') return [`Enter ${p.label.toLowerCase()}.`];
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || n > p.max) return [`${p.label} must be from 0 to ${p.max}.`];
    if (Math.round(n * 2) !== n * 2) return [`${p.label}: use whole or half marks.`];
    return [];
  });
  const components: MarkComponents | null = absent
    ? { absent: true }
    : problems.length === 0
      ? Object.fromEntries(parts.map((p) => [p.key, Number(text[p.key])]))
      : null;
  const total = components ? marksTotal(type, components) : null;
  const grade = components ? gradeForComponents(type, components) : null;

  function onSave() {
    if (!components) return;
    save.mutate([{ studentId: row.studentId, components }], {
      onSuccess: () => {
        toast(`Saved ${row.name}'s marks.`);
        onClose();
      },
      onError: (err) => toast(errorText(err), { tone: 'error' }),
    });
  }

  return (
    <Sheet visible title={row.name} onClose={onClose}>
      <AppText variant="small" tone="muted">
        {row.regNo}
      </AppText>
      <View style={styles.absentRow}>
        <Chip label="Present" selected={!absent} onPress={() => setAbsent(false)} />
        <Chip label="Absent for the exam" selected={absent} onPress={() => setAbsent(true)} />
      </View>
      {!absent
        ? parts.map((p) => (
            <TextField
              key={p.key}
              label={`${p.label} (out of ${p.max})`}
              value={text[p.key] ?? ''}
              onChangeText={(v) => setText((t) => ({ ...t, [p.key]: v.replace(/[^0-9.]/g, '') }))}
              keyboardType="decimal-pad"
              maxLength={5}
              returnKeyType="done"
            />
          ))
        : null}
      <View style={styles.preview} accessible accessibilityLiveRegion="polite">
        {components ? (
          <AppText>
            {absent ? 'Grade Ab (absent)' : `Total ${total ?? 0}/100, grade ${grade ?? ''}`}
            {grade === 'F' && type === 'theory' ? <AppText tone="red"> (needs 15 of 50 in end-sem and 35 overall)</AppText> : null}
            {grade === 'F' && type === 'lab' ? <AppText tone="red"> (needs 50 overall)</AppText> : null}
          </AppText>
        ) : (
          <AppText tone="muted">{problems[0]}</AppText>
        )}
      </View>
      <View style={styles.actions}>
        <Button label="Save marks" disabled={!components} loading={save.isPending} onPress={onSave} />
        <Button variant="secondary" label="Close" onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingHorizontal: spacing.page, gap: spacing.l, paddingTop: spacing.s },
  head: { gap: spacing.s },
  list: { borderWidth: borders.width, borderColor: colors.surface, borderRadius: radii.card, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    paddingHorizontal: spacing.l,
    paddingVertical: spacing.m,
    minHeight: 56,
    borderBottomWidth: 1,
    borderBottomColor: colors.surface,
  },
  pressed: { backgroundColor: colors.surface },
  rowText: { flex: 1 },
  rowResult: { alignItems: 'flex-end' },
  footer: { gap: spacing.s },
  center: { textAlign: 'center' },
  actions: { gap: spacing.m },
  absentRow: { flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap' },
  preview: { minHeight: 24 },
});
