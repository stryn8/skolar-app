// Prisma CLI config (migrate, generate, studio).
// Migrations use DIRECT_URL (Supabase session pooler, port 5432); the running API uses
// DATABASE_URL (transaction pooler, port 6543) through @prisma/adapter-pg, see src/lib/prisma.ts.
import './src/load-env.js';
import { defineConfig } from 'prisma/config';

// Not env('DIRECT_URL'): that throws, which would break `prisma generate` (run on
// `pnpm install`) on a fresh clone before .env exists. Migrate still fails clearly without it.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DIRECT_URL ?? '',
  },
});
