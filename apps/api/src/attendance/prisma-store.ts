import type { PrismaClient } from '../generated/prisma/client.js';
import type { AttendanceStore } from './store.js';

export function prismaAttendanceStore(prisma: PrismaClient): AttendanceStore {
  return {
    async forStudent(studentId, semester, subjectId) {
      const enrollments = await prisma.enrollment.findMany({
        where: { studentId, semester, ...(subjectId ? { subjectId } : {}) },
        select: {
          sectionId: true,
          subject: { select: { id: true, code: true, name: true, type: true, credits: true } },
        },
        orderBy: { subject: { code: 'asc' } },
      });
      if (enrollments.length === 0) return { subjects: [], sessions: [] };

      const rows = await prisma.classSession.findMany({
        where: {
          status: { not: 'Scheduled' },
          OR: enrollments.map((e) => ({ subjectId: e.subject.id, sectionId: e.sectionId })),
        },
        select: {
          id: true,
          subjectId: true,
          date: true,
          period: true,
          periods: true,
          room: true,
          status: true,
          attendance: { where: { studentId }, select: { status: true } },
          labRecords: { where: { studentId }, select: { submitted: true } },
        },
      });

      return {
        subjects: enrollments.map(({ subject }) => ({
          subjectId: subject.id,
          code: subject.code,
          name: subject.name,
          type: subject.type,
          credits: subject.credits.toNumber(),
        })),
        sessions: rows.map((r) => ({
          sessionId: r.id,
          subjectId: r.subjectId,
          date: r.date.toISOString().slice(0, 10),
          period: r.period,
          periods: r.periods,
          room: r.room,
          status: r.status,
          mark: r.attendance[0]?.status ?? null,
          labSubmitted: r.labRecords[0]?.submitted ?? null,
        })),
      };
    },
  };
}
