// `pnpm --filter api marks:release DM702`: the admin step of the marks flow (Draft, Submitted,
// Released) until the admin dashboard exists. Moves the subject's Submitted marks to Released,
// tells its students and teachers, and pushes to any registered phones.
import { releaseMarks } from '../src/academics/service.js';
import { prismaAcademicStore, prismaDeviceTokens } from '../src/academics/prisma-store.js';
import { prisma } from '../src/lib/prisma.js';
import { expoPusher, type Pusher } from '../src/push/expo.js';

const code = process.argv[2]?.trim().toUpperCase();
if (!code) {
  console.error('Give a subject code, for example: pnpm --filter api marks:release DM702');
  process.exit(1);
}

try {
  const subject = await prisma.subject.findUnique({ where: { code }, select: { id: true, name: true } });
  if (!subject) throw new Error(`No subject with code ${code}.`);
  const real = expoPusher({ devices: prismaDeviceTokens(prisma), accessToken: process.env.EXPO_ACCESS_TOKEN || undefined });
  const sending: Promise<void>[] = [];
  const push: Pusher = (notes) => {
    const p = real(notes);
    sending.push(p);
    return p;
  };
  const { released } = await releaseMarks(prismaAcademicStore(prisma, push), subject.id, new Date());
  await Promise.all(sending);
  console.log(released === 0 ? `${subject.name}: no submitted marks to release.` : `${subject.name}: released ${released} students' marks.`);
} finally {
  await prisma.$disconnect();
}
