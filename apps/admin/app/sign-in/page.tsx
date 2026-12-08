'use client';
// Admin sign-in: the email on file gets a 6-digit code (same API flow as the teacher backup).
// The reply never says whether the email is on file (rule 8); only an admin row gets past /me.
import {
  codeRequestResponseSchema,
  emailInputSchema,
  sessionResponseSchema,
  signInCodeSchema,
} from '@skolar/shared';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { ApiError, api } from '@/lib/api';
import { NOT_ADMIN_MESSAGE, loadAdmin } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export default function SignInPage() {
  return (
    <Suspense>
      <SignIn />
    </Suspense>
  );
}

function SignIn() {
  const router = useRouter();
  const params = useSearchParams();
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [hint, setHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(params.get('reason') === 'not-admin' ? NOT_ADMIN_MESSAGE : null);

  async function requestCode(e: FormEvent) {
    e.preventDefault();
    const parsed = emailInputSchema.safeParse(email);
    if (!parsed.success) return setError('Enter a valid email.');
    setBusy(true);
    setError(null);
    try {
      const res = await api('/auth/code/request', { schema: codeRequestResponseSchema, method: 'POST', body: { email: parsed.data }, anonymous: true });
      setHint(res.emailHint);
      setStep('code');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the code.');
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    const parsed = signInCodeSchema.safeParse(code);
    if (!parsed.success) return setError('Enter the 6-digit code.');
    setBusy(true);
    setError(null);
    try {
      const session = await api('/auth/code/verify', {
        schema: sessionResponseSchema,
        method: 'POST',
        body: { email: emailInputSchema.parse(email), code: parsed.data },
        anonymous: true,
      });
      const { error: setErr } = await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
      if (setErr) throw new Error('Sign-in did not work. Try again.');
      await loadAdmin();
      router.replace('/overview');
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'not_admin' || err.status === 403)) {
        await supabase.auth.signOut({ scope: 'local' });
        setError(err.code === 'not_admin' ? NOT_ADMIN_MESSAGE : err.message);
        setStep('email');
        setCode('');
      } else {
        setError(err instanceof Error ? err.message : 'Sign-in did not work. Try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="sign-in">
      <div className="sign-in-box">
        <Image src="/wordmark.png" alt="Skolar" width={133} height={36} priority />
        <h1>College office sign-in</h1>
        {step === 'email' ? (
          <form className="stack" onSubmit={requestCode} noValidate>
            <p className="muted">Enter the admin email the college has on file. We will email you a 6-digit code.</p>
            <label className="stack" style={{ gap: 8 }}>
              <span>Email</span>
              <input className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />
            </label>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <button className="button" type="submit" disabled={busy}>
              {busy ? 'Sending…' : 'Send code'}
            </button>
          </form>
        ) : (
          <form className="stack" onSubmit={verify} noValidate>
            <p className="muted">If this email is on file, a code is on its way to {hint}. It can take a minute.</p>
            <label className="stack" style={{ gap: 8 }}>
              <span>6-digit code</span>
              <input
                className="input num"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                autoFocus
              />
            </label>
            {error ? <p className="form-error" role="alert">{error}</p> : null}
            <button className="button" type="submit" disabled={busy}>
              {busy ? 'Checking…' : 'Sign in'}
            </button>
            <button
              className="link-button"
              type="button"
              onClick={() => {
                setStep('email');
                setCode('');
                setError(null);
              }}
            >
              Use a different email
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
