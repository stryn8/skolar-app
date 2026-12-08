import type { PrismaClient } from '../generated/prisma/client.js';
import { rowIdOf, type Identity, type IdentityStore } from './identity.js';

export function prismaIdentityStore(prisma: PrismaClient): IdentityStore {
  return {
    async findByEmail(email) {
      const [contact, teacher, admin] = await Promise.all([
        prisma.contact.findUnique({ where: { email }, include: { student: true } }),
        prisma.teacher.findUnique({ where: { email } }),
        prisma.admin.findUnique({ where: { email } }),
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
      if (admin) {
        found.push({ role: 'admin', adminId: admin.id, authUserId: admin.authUserId, email: admin.email, name: admin.name });
      }
      return found;
    },

    async link(identity, userId) {
      await prisma.$transaction(async (tx) => {
        const ownId = rowIdOf(identity);
        await tx.student.updateMany({ where: { authUserId: userId, NOT: { id: ownId } }, data: { authUserId: null } });
        await tx.teacher.updateMany({ where: { authUserId: userId, NOT: { id: ownId } }, data: { authUserId: null } });
        await tx.admin.updateMany({ where: { authUserId: userId, NOT: { id: ownId } }, data: { authUserId: null } });
        if (identity.role === 'student') {
          await tx.student.update({ where: { id: identity.studentId }, data: { authUserId: userId } });
        } else if (identity.role === 'teacher') {
          await tx.teacher.update({ where: { id: identity.teacherId }, data: { authUserId: userId } });
        } else {
          await tx.admin.update({ where: { id: identity.adminId }, data: { authUserId: userId } });
        }
      });
    },
  };
}
