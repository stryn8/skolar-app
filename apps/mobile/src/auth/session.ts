// Who is signed in. `me` (GET /me) is kept in SecureStore too, so the app opens straight to
// the right home screen when the free server is asleep or the phone is offline.
import { meResponseSchema, type MeResponse } from '@skolar/shared';
import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';
import { ApiError, api } from '@/lib/api';
import { supabase } from '@/lib/supabase';

const ME_KEY = 'skolar.me';

export type SessionStatus = 'restoring' | 'signedOut' | 'signedIn';

interface SessionState {
  status: SessionStatus;
  me: MeResponse | null;
  /** Called once at start-up, before the splash screen hides. */
  restore: () => Promise<void>;
  /** After Google or code sign-in: loads /me and remembers it. Throws ApiError (e.g. 403 not_registered). */
  completeSignIn: () => Promise<MeResponse>;
  signOut: () => Promise<void>;
}

async function saveMe(me: MeResponse | null): Promise<void> {
  if (me) await SecureStore.setItemAsync(ME_KEY, JSON.stringify(me));
  else await SecureStore.deleteItemAsync(ME_KEY);
}

async function cachedMe(): Promise<MeResponse | null> {
  const raw = await SecureStore.getItemAsync(ME_KEY);
  const parsed = raw ? meResponseSchema.safeParse(JSON.parse(raw)) : null;
  return parsed?.success ? parsed.data : null;
}

/** The app is for students and teachers; an admin account is refused here (web dashboard only). */
async function fetchMe(): Promise<MeResponse> {
  const me = await api('/me', { schema: meResponseSchema });
  if (me.role === 'admin') throw new ApiError(403, 'web_only', 'Admins use the web dashboard.');
  return me;
}

/** 401 or 403 from /me means this session must end (token revoked, email removed from admin data). */
const mustSignOut = (error: unknown) => error instanceof ApiError && (error.status === 401 || error.status === 403);

export const useSession = create<SessionState>((set, get) => ({
  status: 'restoring',
  me: null,

  async restore() {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      await saveMe(null);
      set({ status: 'signedOut', me: null });
      return;
    }
    const cached = await cachedMe();
    if (cached) {
      set({ status: 'signedIn', me: cached });
      // Check in the background; keep the cached profile if the server cannot be reached.
      fetchMe()
        .then(async (me) => {
          await saveMe(me);
          set({ me });
        })
        .catch((error: unknown) => {
          if (mustSignOut(error)) void get().signOut();
        });
      return;
    }
    try {
      await get().completeSignIn();
    } catch {
      await get().signOut();
    }
  },

  async completeSignIn() {
    const me = await fetchMe();
    await saveMe(me);
    set({ status: 'signedIn', me });
    return me;
  },

  async signOut() {
    // Local sign-out works offline; the refresh token is also revoked when the server is reachable.
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    await saveMe(null);
    set({ status: 'signedOut', me: null });
  },
}));

// The refresh token was revoked or expired elsewhere: drop to the sign-in screen.
supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT' && useSession.getState().status === 'signedIn') {
    void saveMe(null);
    useSession.setState({ status: 'signedOut', me: null });
  }
});
