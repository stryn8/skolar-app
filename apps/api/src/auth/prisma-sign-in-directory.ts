import type { PrismaClient } from '../generated/prisma/client.js';
import type { SignInDirectory } from './sign-in-codes.js';

export function prismaSignInDirectory(prisma: PrismaClient): SignInDirectory {
  return {
    async emailForRegNo(regNo) {
      // Only a contact that belongs to a student can sign in.
      const contact = await prisma.contact.findFirst({ where: { regNo, student: { isNot: null } }, select: { email: true } });
      return contact?.email ?? null;
    },
    async staffEmail(email) {
      const [teacher, admin] = await Promise.all([
        prisma.teacher.findUnique({ where: { email }, select: { email: true } }),
        prisma.admin.findUnique({ where: { email }, select: { email: true } }),
      ]);
      return teacher?.email ?? admin?.email ?? null;
    },
  };
}
