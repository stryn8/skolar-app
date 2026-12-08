// `pnpm --filter api db:check-hook`: proves the Before User Created allow-list works.
// Runs inside one transaction that is always rolled back, so it leaves no rows behind.
// Checks that only supabase_auth_admin (the role Supabase Auth uses) may execute it. The
// postgres user cannot switch to that role, so the calls run as postgres; the function is
// SECURITY DEFINER, so its body runs as its owner either way. Uses only @example.com addresses.
import { prisma } from '../src/lib/prisma.js';

const ROLLBACK = Symbol('rollback');
const studentEmail = 'hook-check-student@example.com';
const teacherEmail = 'hook-check-teacher@example.com';
const adminEmail = 'hook-check-admin@example.com';

type Case = { label: string; email: string | null; allow: boolean };
const cases: Case[] = [
  { label: 'student email on file', email: studentEmail, allow: true },
  { label: 'teacher email on file', email: teacherEmail, allow: true },
  { label: 'admin email on file', email: adminEmail, allow: true },
  { label: 'same email, other case and spaces', email: '  Hook-Check-Student@Example.com ', allow: true },
  { label: 'unknown email', email: 'nobody-hook-check@example.com', allow: false },
  { label: 'no email at all', email: null, allow: false },
];

let failures = 0;

try {
  await prisma.$transaction(async (tx) => {
    await tx.contact.create({ data: { regNo: 'HOOKCHECK01', email: studentEmail } });
    await tx.teacher.create({ data: { name: 'Hook Check', email: teacherEmail, department: 'Test' } });
    await tx.admin.create({ data: { name: 'Hook Check', email: adminEmail } });

    const privileges = await tx.$queryRaw<{ anon: boolean; authed: boolean; auth_admin: boolean }[]>`
      select has_function_privilege('anon', 'public.hook_before_user_created(jsonb)', 'execute') as anon,
             has_function_privilege('authenticated', 'public.hook_before_user_created(jsonb)', 'execute') as authed,
             has_function_privilege('supabase_auth_admin', 'public.hook_before_user_created(jsonb)', 'execute') as auth_admin`;
    const p = privileges[0];
    const grantsOk = p?.anon === false && p.authed === false && p.auth_admin === true;
    console.log(`${grantsOk ? 'PASS' : 'FAIL'}  execute: anon=${p?.anon} authenticated=${p?.authed} supabase_auth_admin=${p?.auth_admin}`);
    if (!grantsOk) failures++;

    for (const c of cases) {
      const event = { metadata: { name: 'before-user-created' }, user: c.email === null ? {} : { email: c.email } };
      const rows = await tx.$queryRaw<{ result: { error?: { http_code: number } } }[]>`
        select public.hook_before_user_created(${JSON.stringify(event)}::jsonb) as result`;
      const result = rows[0]?.result;
      const allowed = result !== undefined && result.error === undefined;
      const ok = allowed === c.allow && (c.allow || result?.error?.http_code === 403);
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.label}: ${allowed ? 'allowed' : `refused (${result?.error?.http_code})`}`);
      if (!ok) failures++;
    }
    throw ROLLBACK;
  });
} catch (error) {
  if (error !== ROLLBACK) throw error;
} finally {
  await prisma.$disconnect();
}

console.log(failures === 0 ? 'All hook checks passed (test rows rolled back).' : `${failures} hook check(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;
