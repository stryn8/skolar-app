import type { Prisma, PrismaClient } from '../generated/prisma/client.js';
import type { DeviceTokens, PushNote, Pusher } from '../push/expo.js';
import type { AcademicStore, NewNotification, Recipient, SubjectInfo } from './store.js';

type Db = PrismaClient | Prisma.TransactionClient;

const subjectSelect = { id: true, code: true, name: true, type: true, credits: true } satisfies Prisma.SubjectSelect;
const toSubject = (s: Prisma.SubjectGetPayload<{ select: typeof subjectSelect }>): SubjectInfo => ({ ...s, credits: Number(s.credits) });

const whereRecipient = (who: Recipient) => ('studentId' in who ? { studentId: who.studentId } : { teacherId: who.teacherId });

/** Sections a teacher takes this subject for (from slots and classes, so extra classes count too). */
async function sectionsTaught(db: Db, teacherId: string, subjectId: string): Promise<string[]> {
  const [slots, sessions] = await Promise.all([
    db.timetableSlot.findMany({ where: { teacherId, subjectId }, select: { sectionId: true }, distinct: ['sectionId'] }),
    db.classSession.findMany({ where: { teacherId, subjectId }, select: { sectionId: true }, distinct: ['sectionId'] }),
  ]);
  return [...new Set([...slots, ...sessions].map((r) => r.sectionId))];
}

const toPushNote = (n: NewNotification): PushNote => ({ studentId: n.studentId, teacherId: n.teacherId, title: n.title, body: n.body, data: n.data });

/**
 * @param push sends notifications to phones once the transaction that saved them has committed.
 */
export function prismaAcademicStore(db: Db, push?: Pusher, pending?: NewNotification[]): AcademicStore {
  const store: AcademicStore = {
    async subject(id) {
      const s = await db.subject.findUnique({ where: { id }, select: subjectSelect });
      return s ? toSubject(s) : null;
    },

    async isEnrolled(studentId, subjectId, semester) {
      return (await db.enrollment.count({ where: { studentId, subjectId, semester } })) > 0;
    },

    async teaches(teacherId, subjectId) {
      return (await sectionsTaught(db, teacherId, subjectId)).length > 0;
    },

    async syllabus(subjectId) {
      return db.syllabusItem.findMany({ where: { subjectId }, select: { id: true, module: true, topic: true, isExperiment: true, order: true }, orderBy: { order: 'asc' } });
    },

    async enrolledSubjects(studentId, semester) {
      const rows = await db.enrollment.findMany({ where: { studentId, semester }, select: { subject: { select: subjectSelect } } });
      return rows.map((r) => toSubject(r.subject));
    },

    async studentMarks(studentId, semester) {
      const rows = await db.marks.findMany({
        where: { enrollment: { studentId, semester } },
        select: {
          enrollmentId: true,
          state: true,
          components: true,
          total: true,
          grade: true,
          enrollment: { select: { studentId: true, subject: { select: subjectSelect } } },
        },
      });
      return rows.map((r) => ({
        enrollmentId: r.enrollmentId,
        studentId: r.enrollment.studentId,
        subject: toSubject(r.enrollment.subject),
        state: r.state,
        components: r.components,
        total: r.total === null ? null : Number(r.total),
        grade: r.grade,
      }));
    },

    async pastResults(studentId, beforeSemester) {
      const rows = await db.semesterResult.findMany({ where: { studentId, semester: { lt: beforeSemester } } });
      return rows.map((r) => ({ semester: r.semester, credits: Number(r.credits), creditPoints: Number(r.creditPoints), sgpa: Number(r.sgpa) }));
    },

    async teacherSubjects(teacherId) {
      const [slots, sessions] = await Promise.all([
        db.timetableSlot.findMany({ where: { teacherId }, select: { subjectId: true }, distinct: ['subjectId'] }),
        db.classSession.findMany({ where: { teacherId }, select: { subjectId: true }, distinct: ['subjectId'] }),
      ]);
      const ids = [...new Set([...slots, ...sessions].map((r) => r.subjectId))];
      const rows = await db.subject.findMany({ where: { id: { in: ids } }, select: subjectSelect, orderBy: { code: 'asc' } });
      return rows.map(toSubject);
    },

    async studentNames(studentIds) {
      if (studentIds.length === 0) return [];
      return db.student.findMany({ where: { id: { in: studentIds } }, select: { id: true, regNo: true, name: true } });
    },

    async classEnrollments(teacherId, subjectId) {
      const sections = await sectionsTaught(db, teacherId, subjectId);
      if (sections.length === 0) return [];
      const rows = await db.enrollment.findMany({ where: { subjectId, sectionId: { in: sections } }, select: { id: true, studentId: true } });
      return rows.map((r) => ({ enrollmentId: r.id, studentId: r.studentId }));
    },

    async subjectEnrollments(subjectId) {
      const rows = await db.enrollment.findMany({ where: { subjectId }, select: { id: true, studentId: true } });
      return rows.map((r) => ({ enrollmentId: r.id, studentId: r.studentId }));
    },

    async marksOf(enrollmentIds) {
      if (enrollmentIds.length === 0) return [];
      return db.marks.findMany({ where: { enrollmentId: { in: enrollmentIds } }, select: { enrollmentId: true, state: true, components: true } });
    },

    async upsertMarks(rows) {
      for (const r of rows) {
        const data = { components: r.components as Prisma.InputJsonValue, total: r.total, grade: r.grade };
        await db.marks.upsert({ where: { enrollmentId: r.enrollmentId }, create: { enrollmentId: r.enrollmentId, ...data }, update: data });
      }
    },

    async moveState(enrollmentIds, from, to, at) {
      if (enrollmentIds.length === 0) return [];
      const rows = await db.marks.findMany({ where: { enrollmentId: { in: enrollmentIds }, state: from }, select: { enrollmentId: true } });
      const ids = rows.map((r) => r.enrollmentId);
      if (ids.length === 0) return [];
      await db.marks.updateMany({
        where: { enrollmentId: { in: ids }, state: from },
        data: { state: to, ...(to === 'Submitted' ? { submittedAt: at } : {}), ...(to === 'Released' ? { releasedAt: at } : {}) },
      });
      return ids;
    },

    async teachersOf(subjectId) {
      const [slots, sessions] = await Promise.all([
        db.timetableSlot.findMany({ where: { subjectId }, select: { teacherId: true }, distinct: ['teacherId'] }),
        db.classSession.findMany({ where: { subjectId }, select: { teacherId: true }, distinct: ['teacherId'] }),
      ]);
      return [...new Set([...slots, ...sessions].map((r) => r.teacherId))];
    },

    async studentsOf(enrollmentIds) {
      if (enrollmentIds.length === 0) return [];
      const rows = await db.enrollment.findMany({ where: { id: { in: enrollmentIds } }, select: { studentId: true }, distinct: ['studentId'] });
      return rows.map((r) => r.studentId);
    },

    async notifications(who, limit) {
      return db.notification.findMany({
        where: whereRecipient(who),
        select: { id: true, type: true, title: true, body: true, data: true, createdAt: true, readAt: true },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });
    },

    async unreadCount(who) {
      return db.notification.count({ where: { ...whereRecipient(who), readAt: null } });
    },

    async markRead(who, ids, at) {
      await db.notification.updateMany({ where: { ...whereRecipient(who), readAt: null, ...(ids ? { id: { in: ids } } : {}) }, data: { readAt: at } });
    },

    async notify(rows) {
      if (rows.length === 0) return;
      await db.notification.createMany({ data: rows });
      if (pending) pending.push(...rows);
      else void push?.(rows.map(toPushNote));
    },

    async saveDevice(who, expoPushToken) {
      // A token belongs to one phone; if someone else signs in on it, it moves to them.
      const owner = 'studentId' in who ? { studentId: who.studentId, teacherId: null } : { teacherId: who.teacherId, studentId: null };
      await db.device.upsert({ where: { expoPushToken }, create: { expoPushToken, ...owner }, update: owner });
    },

    async audit(rows) {
      if (rows.length === 0) return;
      await db.auditLog.createMany({
        data: rows.map((r) => ({
          actorKind: r.actorTeacherId ? ('Teacher' as const) : r.actorAdminId ? ('Admin' as const) : ('System' as const),
          actorTeacherId: r.actorTeacherId,
          actorAdminId: r.actorAdminId ?? null,
          entity: 'Marks',
          entityId: r.entityId,
          before: r.before === null || r.before === undefined ? undefined : (r.before as Prisma.InputJsonValue),
          after: r.after === null || r.after === undefined ? undefined : (r.after as Prisma.InputJsonValue),
        })),
      });
    },

    async transaction(fn) {
      if (pending) return fn(store);
      const queued: NewNotification[] = [];
      const result = await (db as PrismaClient).$transaction((tx) => fn(prismaAcademicStore(tx, push, queued)), { timeout: 20_000 });
      if (queued.length > 0) void push?.(queued.map(toPushNote));
      return result;
    },
  };
  return store;
}

/** Device tokens for the push sender. */
export function prismaDeviceTokens(db: PrismaClient): DeviceTokens {
  return {
    async tokensFor({ studentIds, teacherIds }) {
      const rows = await db.device.findMany({
        where: { OR: [{ studentId: { in: studentIds } }, { teacherId: { in: teacherIds } }] },
        select: { expoPushToken: true, studentId: true, teacherId: true },
      });
      return rows.map((r) => ({ token: r.expoPushToken, studentId: r.studentId, teacherId: r.teacherId }));
    },
    async forget(tokens) {
      await db.device.deleteMany({ where: { expoPushToken: { in: tokens } } });
    },
  };
}
