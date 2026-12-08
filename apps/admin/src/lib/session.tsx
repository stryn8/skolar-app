'use client';
// The signed-in admin. The role comes from GET /me (admin data), never from the browser:
// a student or teacher who signs in here is signed straight out again.
import { meResponseSchema, type MeResponse } from '@skolar/shared';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, api } from './api';
import { supabase } from './supabase';

type AdminMe = Extract<MeResponse, { role: 'admin' }>;

export const NOT_ADMIN_MESSAGE = 'This account is not an admin account. Students and teachers use the Skolar app.';

/** Loads /me; signs out and throws when the account is not an admin. */
export async function loadAdmin(): Promise<AdminMe> {
  const me = await api('/me', { schema: meResponseSchema });
  if (me.role !== 'admin') {
    await supabase.auth.signOut({ scope: 'local' });
    throw new ApiError(403, 'not_admin', NOT_ADMIN_MESSAGE);
  }
  return me;
}

interface Session {
  me: AdminMe;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function useAdmin(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useAdmin() outside <AdminSession>');
  return session;
}

/** Shows children only for a signed-in admin; anyone else goes to the sign-in page. */
export function AdminSession({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<AdminMe | null>(null);

  useEffect(() => {
    let live = true;
    loadAdmin()
      .then((m) => live && setMe(m))
      .catch((error: unknown) => {
        if (!live) return;
        const reason = error instanceof ApiError && error.code === 'not_admin' ? '?reason=not-admin' : '';
        router.replace(`/sign-in${reason}`);
      });
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') router.replace('/sign-in');
    });
    return () => {
      live = false;
      data.subscription.unsubscribe();
    };
  }, [router]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    router.replace('/sign-in');
  }, [router]);

  if (!me) return fallback;
  return <SessionContext.Provider value={{ me, signOut }}>{children}</SessionContext.Provider>;
}

/** Loads one API resource; `reload` fetches it again (after a release, for example). */
export function useApiData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await load());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
    // `load` is a stable module-level function in every caller.
  }, [load]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, loading, reload };
}
