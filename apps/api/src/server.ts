import './load-env.js';
import { createApp } from './app.js';
import { prismaAttendanceStore } from './attendance/prisma-store.js';
import { prismaIdentityStore } from './auth/prisma-identity-store.js';
import { prismaSignInDirectory } from './auth/prisma-sign-in-directory.js';
import { supabaseCodeService } from './auth/sign-in-codes.js';
import { supabaseTokenVerifier } from './auth/token.js';
import { prisma } from './lib/prisma.js';
import { prismaTeachingStore } from './teaching/prisma-store.js';
import { prismaAcademicStore, prismaDeviceTokens } from './academics/prisma-store.js';
import { prismaAdminStore } from './admin/prisma-store.js';
import { expoPusher } from './push/expo.js';
import { requireEnv } from './load-env.js';

const port = Number(process.env.PORT ?? 3001);

// Phones get pushes once they register a token (needs the app's Expo projectId and FCM keys).
const push = expoPusher({ devices: prismaDeviceTokens(prisma), accessToken: process.env.EXPO_ACCESS_TOKEN || undefined });

const app = createApp({
  verifyToken: supabaseTokenVerifier(),
  identities: prismaIdentityStore(prisma),
  codes: supabaseCodeService(),
  directory: prismaSignInDirectory(prisma),
  hintSecret: requireEnv('CODE_HINT_SECRET'),
  attendance: prismaAttendanceStore(prisma),
  teaching: prismaTeachingStore(prisma, push),
  academics: prismaAcademicStore(prisma, push),
  admin: prismaAdminStore(prisma),
});

app.listen(port, () => {
  console.log(`Skolar API listening on http://localhost:${port}`);
});
