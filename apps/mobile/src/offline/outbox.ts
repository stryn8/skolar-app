// Marks set on this phone, and saved batches waiting to upload (mobile rules: offline marking).
import { randomUUID } from 'expo-crypto';
import { database } from './db';

export type MarkKind = 'attendance' | 'lab';

export interface LocalMark {
  studentId: string;
  kind: MarkKind;
  /** 'Present' / 'Absent' for attendance, 'true' / 'false' for lab records. */
  value: string;
  state: 'draft' | 'queued';
}

export interface OutboxRow {
  id: number;
  idempotencyKey: string;
  sessionId: string;
  kind: MarkKind;
  body: string;
  createdAt: number;
  attempts: number;
  failed: number;
  lastError: string | null;
}

/** One tap: the mark is kept on the phone at once, before any Save. */
export async function setLocalMark(sessionId: string, studentId: string, kind: MarkKind, value: string): Promise<void> {
  await database().runAsync(
    `INSERT INTO local_marks (sessionId, studentId, kind, value, state) VALUES (?, ?, ?, ?, 'draft')
     ON CONFLICT (sessionId, studentId, kind) DO UPDATE SET value = excluded.value, state = 'draft'`,
    sessionId,
    studentId,
    kind,
    value,
  );
}

export async function localMarks(sessionId: string): Promise<LocalMark[]> {
  return database().getAllAsync<LocalMark>('SELECT studentId, kind, value, state FROM local_marks WHERE sessionId = ?', sessionId);
}

/** Throw away unsaved taps for a class (Discard changes). */
export async function discardDrafts(sessionId: string, kind: MarkKind): Promise<void> {
  await database().runAsync(`DELETE FROM local_marks WHERE sessionId = ? AND kind = ? AND state = 'draft'`, sessionId, kind);
}

/**
 * Save: every student's mark goes into one batch with a new idempotency key (rule 6), in the
 * same local transaction that marks those values as waiting for the server.
 */
export async function queueBatch(sessionId: string, kind: MarkKind, entries: Array<{ studentId: string; value: string }>): Promise<string> {
  const key = randomUUID();
  const body =
    kind === 'attendance'
      ? { idempotencyKey: key, marks: entries.map((e) => ({ studentId: e.studentId, mark: e.value })) }
      : { idempotencyKey: key, records: entries.map((e) => ({ studentId: e.studentId, submitted: e.value === 'true' })) };
  const db = database();
  await db.withExclusiveTransactionAsync(async (tx) => {
    for (const e of entries) {
      await tx.runAsync(
        `INSERT INTO local_marks (sessionId, studentId, kind, value, state) VALUES (?, ?, ?, ?, 'queued')
         ON CONFLICT (sessionId, studentId, kind) DO UPDATE SET value = excluded.value, state = 'queued'`,
        sessionId,
        e.studentId,
        kind,
        e.value,
      );
    }
    await tx.runAsync(
      'INSERT INTO outbox (idempotencyKey, sessionId, kind, body, createdAt) VALUES (?, ?, ?, ?, ?)',
      key,
      sessionId,
      kind,
      JSON.stringify(body),
      Date.now(),
    );
  });
  return key;
}

export async function nextToSend(): Promise<OutboxRow | null> {
  return database().getFirstAsync<OutboxRow>('SELECT * FROM outbox WHERE failed = 0 ORDER BY id LIMIT 1');
}

/** The server confirmed this batch: drop it, and once nothing else waits, drop the queued marks too. */
export async function confirmSent(row: OutboxRow): Promise<void> {
  await database().withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync('DELETE FROM outbox WHERE id = ?', row.id);
    const left = await tx.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM outbox WHERE sessionId = ? AND kind = ?', row.sessionId, row.kind);
    if ((left?.n ?? 0) === 0) {
      await tx.runAsync(`DELETE FROM local_marks WHERE sessionId = ? AND kind = ? AND state = 'queued'`, row.sessionId, row.kind);
    }
  });
}

export async function noteAttempt(row: OutboxRow, error: string, failed: boolean): Promise<void> {
  await database().runAsync('UPDATE outbox SET attempts = attempts + 1, lastError = ?, failed = ? WHERE id = ?', error, failed ? 1 : 0, row.id);
}

/** The server refused a batch for good: forget it and the marks it carried. */
export async function dropFailed(sessionId: string, kind: MarkKind): Promise<void> {
  await database().withExclusiveTransactionAsync(async (tx) => {
    await tx.runAsync('DELETE FROM outbox WHERE sessionId = ? AND kind = ? AND failed = 1', sessionId, kind);
    const left = await tx.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM outbox WHERE sessionId = ? AND kind = ?', sessionId, kind);
    if ((left?.n ?? 0) === 0) await tx.runAsync(`DELETE FROM local_marks WHERE sessionId = ? AND kind = ? AND state = 'queued'`, sessionId, kind);
  });
}

export async function outboxSummary(): Promise<Array<{ sessionId: string; kind: MarkKind; waiting: number; failed: number; lastError: string | null }>> {
  return database().getAllAsync(
    `SELECT sessionId, kind, SUM(failed = 0) AS waiting, SUM(failed = 1) AS failed, MAX(CASE WHEN failed = 1 THEN lastError END) AS lastError
     FROM outbox GROUP BY sessionId, kind`,
  );
}
