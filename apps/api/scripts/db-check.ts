// `pnpm --filter api db:check`: proves the runtime connection (DATABASE_URL via adapter-pg)
// works. Prints only the server facts, never the URL.
import { prisma } from '../src/lib/prisma.js';

try {
  const rows = await prisma.$queryRaw<{ db: string; usr: string; version: string }[]>`
    select current_database() as db, current_user as usr, split_part(version(), ' ', 2) as version`;
  const row = rows[0];
  console.log(`Connected: database ${row?.db}, user ${row?.usr}, Postgres ${row?.version}`);
} finally {
  await prisma.$disconnect();
}
