import type { SessionStatus } from '@skolar/shared';
import type { PrismaClient } from '../generated/prisma/client.js';
import type { AdminStore } from './store.js';

const ymd = (d: Date) => d.toISOString().slice(0, 10);

export function prismaAdminStore(db: PrismaClient): AdminStore {
  return {
    async counts() {
      const [students, teachers, subjects, sections] = await Promise.all([
        db.student.count(),
        db.teacher.count(),
        db.subject.count(),
        db.section.count({ where: { type: 'class' } }),
      ]);
      return { students, teachers, subjects, sections };
    },

    async sessionStatusesOn(date) {
      const rows = await db.classSession.findMany({ where: { date: new Date(`${date}T00:00:00Z`) }, select: { status: true } });
      return rows.map((r) => r.status);
    },

    async subjects() {
      const rows = await db.subject.findMany({ select: { id: true, code: true, name: true, type: true, credits: true }, orderBy: { code: 'asc' } });
      return rows.map((s) => ({ ...s, credits: Number(s.credits) }));
    },

    async currentEnrollments() {
      const rows = await db.$queryRaw<Array<{ enrollmentId: string; studentId: string; subjectId: string; section: string }>>`
        select e.id as "enrollmentId", e."studentId", e."subjectId", sec.name as section
        from "Enrollment" e
        join "Student" st on st.id = e."studentId" and st.semester = e.semester
        join "Section" sec on sec.id = e."sectionId"`;
      return rows;
    },

    async attendanceTallies() {
      // Rule 2: only Held and Extra classes count; Cancelled and Rescheduled are left out.
      const rows = await db.$queryRaw<Array<{ studentId: string; subjectId: string; attended: bigint; total: bigint }>>`
        select r."studentId", s."subjectId",
               count(*) filter (where r.status = 'Present') as attended,
               count(*) as total
        from "AttendanceRecord" r
        join "ClassSession" s on s.id = r."sessionId"
        where s.status in ('Held', 'Extra')
        group by r."studentId", s."subjectId"`;
      return rows.map((r) => ({ studentId: r.studentId, subjectId: r.subjectId, attended: Number(r.attended), total: Number(r.total) }));
    },

    async changedSessions(limit) {
      const rows = await db.$queryRaw<
        Array<{
          sessionId: string;
          subject: string;
          section: string;
          teacher: string;
          status: SessionStatus;
          date: Date;
          period: number;
          periods: number;
          room: string;
          slotRoom: string | null;
          updatedAt: Date;
        }>
      >`
        select cs.id as "sessionId", sub.name as subject, sec.name as section, t.name as teacher,
               cs.status::text as status, cs.date, cs.period, cs.periods, cs.room, sl.room as "slotRoom", cs."updatedAt"
        from "ClassSession" cs
        join "Subject" sub on sub.id = cs."subjectId"
        join "Section" sec on sec.id = cs."sectionId"
        join "Teacher" t on t.id = cs."teacherId"
        left join "TimetableSlot" sl on sl.id = cs."slotId"
        where cs.status in ('Cancelled', 'Rescheduled', 'Extra')
           or (sl.room is not null and sl.room <> cs.room)
        order by cs."updatedAt" desc, cs.date desc, cs.period desc
        limit ${limit}`;
      return rows.map((r) => ({ ...r, date: ymd(r.date) }));
    },

    async marks() {
      const rows = await db.$queryRaw<
        Array<{ enrollmentId: string; subjectId: string; state: 'Draft' | 'Submitted' | 'Released'; total: string | null; grade: string | null; submittedAt: Date | null }>
      >`
        select m."enrollmentId", e."subjectId", m.state::text as state, m.total::text as total, m.grade, m."submittedAt"
        from "Marks" m
        join "Enrollment" e on e.id = m."enrollmentId"
        join "Student" st on st.id = e."studentId" and st.semester = e.semester`;
      return rows.map((r) => ({ ...r, total: r.total === null ? null : Number(r.total) }));
    },

    async students() {
      const rows = await db.student.findMany({
        select: { id: true, regNo: true, name: true, branch: true, semester: true, contact: { select: { email: true } } },
      });
      return rows.map(({ contact, ...s }) => ({ ...s, email: contact.email }));
    },

    async teachers() {
      return db.teacher.findMany({ select: { id: true, name: true, department: true, email: true } });
    },

    async slots() {
      const rows = await db.timetableSlot.findMany({
        select: { teacherId: true, subjectId: true, teacher: { select: { name: true } }, section: { select: { name: true } } },
      });
      return rows.map((r) => ({ teacherId: r.teacherId, subjectId: r.subjectId, teacher: r.teacher.name, section: r.section.name }));
    },

    async syllabusCounts() {
      const rows = await db.syllabusItem.groupBy({ by: ['subjectId'], _count: { _all: true } });
      return new Map(rows.map((r) => [r.subjectId, r._count._all]));
    },
  };
}
