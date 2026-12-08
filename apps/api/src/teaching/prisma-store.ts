import type { Prisma, PrismaClient } from '../generated/prisma/client.js';
import type { Pusher } from '../push/expo.js';
import type { NotificationInput, SessionRow, SlotRow, TeachingStore } from './store.js';

type Db = PrismaClient | Prisma.TransactionClient;

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);

const sessionSelect = {
  id: true,
  date: true,
  period: true,
  periods: true,
  room: true,
  status: true,
  slotId: true,
  teacherId: true,
  movedFromSessionId: true,
  subject: { select: { id: true, code: true, name: true, type: true } },
  section: { select: { id: true, name: true } },
} satisfies Prisma.ClassSessionSelect;

function toRow(r: Prisma.ClassSessionGetPayload<{ select: typeof sessionSelect }>): SessionRow {
  return { ...r, date: toIso(r.date) };
}

/** Json columns: a missing before/after is left empty rather than stored as JSON null. */
const json = (v: unknown) => (v === null || v === undefined ? undefined : (v as Prisma.InputJsonValue));

/**
 * @param push sends notifications to phones once the transaction that saved them has committed.
 * @param pending set inside a transaction: notifications wait here until the commit.
 */
export function prismaTeachingStore(db: Db, push?: Pusher, pending?: NotificationInput[]): TeachingStore {
  const store: TeachingStore = {
    async session(id) {
      const r = await db.classSession.findUnique({ where: { id }, select: sessionSelect });
      return r ? toRow(r) : null;
    },

    async sessionsOn(date, who) {
      const where: Prisma.ClassSessionWhereInput =
        'teacherId' in who
          ? { date: toDate(date), teacherId: who.teacherId }
          : { date: toDate(date), OR: who.classes.map((c) => ({ subjectId: c.subjectId, sectionId: c.sectionId })) };
      return (await db.classSession.findMany({ where, select: sessionSelect, orderBy: { period: 'asc' } })).map(toRow);
    },

    async sessionsOfClass(subjectId, sectionId) {
      return (await db.classSession.findMany({ where: { subjectId, sectionId }, select: sessionSelect })).map(toRow);
    },

    async movedTo(sessionIds) {
      if (sessionIds.length === 0) return [];
      return (await db.classSession.findMany({ where: { movedFromSessionId: { in: sessionIds } }, select: sessionSelect })).map(toRow);
    },

    async slots(): Promise<SlotRow[]> {
      const rows = await db.timetableSlot.findMany({
        select: {
          id: true,
          weekday: true,
          period: true,
          periods: true,
          room: true,
          subject: { select: { id: true, code: true, name: true, type: true } },
          section: { select: { id: true, name: true } },
          teacher: { select: { id: true, name: true } },
        },
      });
      return rows;
    },

    async enrolled(subjectId, sectionId) {
      const rows = await db.enrollment.findMany({
        where: { subjectId, sectionId },
        select: { student: { select: { id: true, regNo: true, name: true } } },
        orderBy: { student: { regNo: 'asc' } },
      });
      return rows.map((r) => r.student);
    },

    async studentClasses(studentId, semester) {
      return db.enrollment.findMany({ where: { studentId, semester }, select: { subjectId: true, sectionId: true } });
    },

    async marks(sessionIds) {
      if (sessionIds.length === 0) return [];
      return db.attendanceRecord.findMany({ where: { sessionId: { in: sessionIds } }, select: { sessionId: true, studentId: true, status: true } });
    },

    async labRecords(sessionIds) {
      if (sessionIds.length === 0) return [];
      return db.labRecord.findMany({ where: { sessionId: { in: sessionIds } }, select: { sessionId: true, studentId: true, submitted: true } });
    },

    async updateSession(id, patch) {
      await db.classSession.update({ where: { id }, data: patch });
    },

    async createSession(input) {
      const r = await db.classSession.create({ data: { ...input, date: toDate(input.date) }, select: sessionSelect });
      return toRow(r);
    },

    async writeMarks(rows, teacherId) {
      const out: Array<{ id: string; studentId: string }> = [];
      for (const r of rows) {
        const saved = await db.attendanceRecord.upsert({
          where: { sessionId_studentId: { sessionId: r.sessionId, studentId: r.studentId } },
          create: { sessionId: r.sessionId, studentId: r.studentId, status: r.status, updatedById: teacherId },
          update: { status: r.status, updatedById: teacherId },
          select: { id: true, studentId: true },
        });
        out.push(saved);
      }
      return out;
    },

    async writeLabRecords(rows, teacherId) {
      const out: Array<{ id: string; studentId: string }> = [];
      for (const r of rows) {
        const saved = await db.labRecord.upsert({
          where: { sessionId_studentId: { sessionId: r.sessionId, studentId: r.studentId } },
          create: { sessionId: r.sessionId, studentId: r.studentId, submitted: r.submitted, updatedById: teacherId },
          update: { submitted: r.submitted, updatedById: teacherId },
          select: { id: true, studentId: true },
        });
        out.push(saved);
      }
      return out;
    },

    async audit(rows) {
      if (rows.length === 0) return;
      await db.auditLog.createMany({
        data: rows.map((r) => ({
          actorKind: 'Teacher' as const,
          actorTeacherId: r.actorTeacherId,
          entity: r.entity,
          entityId: r.entityId,
          before: json(r.before),
          after: json(r.after),
        })),
      });
    },

    async notify(rows) {
      if (rows.length === 0) return;
      await db.notification.createMany({ data: rows });
      if (pending) pending.push(...rows);
      else void push?.(rows);
    },

    async findKey(key) {
      const row = await db.idempotencyKey.findUnique({ where: { key } });
      return row ? { teacherId: row.teacherId, requestHash: row.requestHash, response: row.response } : null;
    },

    async saveKey(key, value) {
      await db.idempotencyKey.create({
        data: { key, teacherId: value.teacherId, requestHash: value.requestHash, response: value.response as Prisma.InputJsonValue },
      });
    },

    async transaction(fn) {
      if (pending) return fn(store);
      const queued: NotificationInput[] = [];
      const result = await (db as PrismaClient).$transaction((tx) => fn(prismaTeachingStore(tx, push, queued)), { timeout: 20_000 });
      if (queued.length > 0) void push?.(queued);
      return result;
    },
  };
  return store;
}
