// Loads secrets for the API, the Prisma CLI and the seed script.
// apps/api/.env wins; the repo root .env is the fallback. Variables already set
// in the real environment (Render) are never overwritten.
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

const apiEnv = fileURLToPath(new URL('../.env', import.meta.url));
const rootEnv = fileURLToPath(new URL('../../../.env', import.meta.url));

config({ path: [apiEnv, rootEnv], quiet: true });

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name}. Add it to apps/api/.env (see .env.example).`);
  }
  return value;
}
