import './load-env.js';
import { createApp } from './app.js';
import { prismaAttendanceStore } from './attendance/prisma-store.js';
import { prismaIdentityStore } from './auth/prisma-identity-store.js';
import { prismaSignInDirectory } from './auth/prisma-sign-in-directory.js';
import { supabaseCodeService } from './auth/sign-in-codes.js';
import { supabaseTokenVerifier } from './auth/token.js';
import { prisma } from './lib/prisma.js';
import { prismaTeachingStore } from './teaching/prisma-store.js';
import { requireEnv } from './load-env.js';

const port = Number(process.env.PORT ?? 3001);

const app = createApp({
  verifyToken: supabaseTokenVerifier(),
  identities: prismaIdentityStore(prisma),
  codes: supabaseCodeService(),
  directory: prismaSignInDirectory(prisma),
  hintSecret: requireEnv('CODE_HINT_SECRET'),
  attendance: prismaAttendanceStore(prisma),
  teaching: prismaTeachingStore(prisma),
});

app.listen(port, () => {
  console.log(`Skolar API listening on http://localhost:${port}`);
});
