import type { PrismaClient } from '../generated/prisma/client.js';
import type { Identity, IdentityStore } from './identity.js';

export function prismaIdentityStore(prisma: PrismaClient): IdentityStore {
  return {
    async findByEmail(email) {
      const [contact, teacher] = await Promise.all([
        prisma.contact.findUnique({ where: { email }, include: { student: true } }),
        prisma.teacher.findUnique({ where: { email } }),
      ]);
      const found: Identity[] = [];
      if (contact?.student) {
        const s = contact.student;
        found.push({
          role: 'student',
          studentId: s.id,
          authUserId: s.authUserId,
          email: contact.email,
          name: s.name,
          regNo: s.regNo,
          branch: s.branch,
          semester: s.semester,
        });
      }
      if (teacher) {
        found.push({
          role: 'teacher',
          teacherId: teacher.id,
          authUserId: teacher.authUserId,
          email: teacher.email,
          name: teacher.name,
          department: teacher.department,
        });
      }
      return found;
    },

    async link(identity, userId) {
      await prisma.$transaction(async (tx) => {
        const ownId = identity.role === 'student' ? identity.studentId : identity.teacherId;
        await tx.student.updateMany({ where: { authUserId: userId, NOT: { id: ownId } }, data: { authUserId: null } });
        await tx.teacher.updateMany({ where: { authUserId: userId, NOT: { id: ownId } }, data: { authUserId: null } });
        if (identity.role === 'student') {
          await tx.student.update({ where: { id: identity.studentId }, data: { authUserId: userId } });
        } else {
          await tx.teacher.update({ where: { id: identity.teacherId }, data: { authUserId: userId } });
        }
      });
    },
  };
}
