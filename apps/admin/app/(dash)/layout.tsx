'use client';
import type { ReactNode } from 'react';
import { AdminSession } from '@/lib/session';
import { Shell } from '@/ui/Shell';

export default function DashLayout({ children }: { children: ReactNode }) {
  return (
    <AdminSession fallback={<p className="muted loading" style={{ padding: 48 }}>Checking your sign-in…</p>}>
      <Shell>{children}</Shell>
    </AdminSession>
  );
}
