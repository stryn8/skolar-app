'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAdmin } from '@/lib/session';

const NAV = [
  { href: '/overview', label: 'Overview' },
  { href: '/marks', label: 'Marks to release' },
  { href: '/students', label: 'Students' },
  { href: '/teachers', label: 'Teachers' },
  { href: '/subjects', label: 'Subjects' },
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { me, signOut } = useAdmin();
  return (
    <div className="shell">
      <aside className="side">
        <Image src="/wordmark.png" alt="Skolar" width={104} height={28} className="wordmark" priority />
        <p className="side-note">College office</p>
        <nav aria-label="Dashboard">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="nav-link" aria-current={path === item.href ? 'page' : undefined}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="side-foot">
          <p className="who">{me.name}</p>
          <p className="muted small">{me.emailHint}</p>
          <button type="button" className="link-button" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}

export function PageHead({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {note ? <p className="muted">{note}</p> : null}
      </div>
      {children}
    </header>
  );
}

export function LoadState({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (!error) return <p className="muted loading">Loading…</p>;
  return (
    <div className="panel error-panel" role="alert">
      <p>{error}</p>
      <button type="button" className="button ghost" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
