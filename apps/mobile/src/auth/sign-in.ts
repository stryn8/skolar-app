// Sign-in actions used by the login screen (phase 5): Google first, emailed code as backup.
// Screens show `SignInError.message` in the toast; the messages are the final UI wording.
import {
  GoogleSignin,
  isCancelledResponse,
  isErrorWithCode,
  statusCodes,
} from '@react-native-google-signin/google-signin';
import {
  codeRequestResponseSchema,
  sessionResponseSchema,
  type CodeRequest,
  type CodeRequestResponse,
  type CodeVerify,
  type MeResponse,
} from '@skolar/shared';
import { config } from '@/config';
import { ApiError, NetworkError, api } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import { useSession } from './session';

export type SignInErrorKind = 'notRegistered' | 'webOnly' | 'playServices' | 'network' | 'wrongCode' | 'tooMany' | 'failed';

const MESSAGES: Record<SignInErrorKind, string> = {
  notRegistered:
    'This Google account is not registered with Skolar. Use the account your college gave the admin, or sign in with your registration number.',
  webOnly: 'This is an admin account. Admins use the Skolar web dashboard, not the app.',
  playServices: 'Google Play services are missing or out of date on this phone.',
  network: 'Cannot reach Skolar. Check your connection and try again.',
  wrongCode: 'That code is wrong or has expired.',
  tooMany: 'Too many tries. Wait a few minutes and try again.',
  failed: 'Sign-in did not work. Try again.',
};

export class SignInError extends Error {
  constructor(readonly kind: SignInErrorKind) {
    super(MESSAGES[kind]);
    this.name = 'SignInError';
  }
}

GoogleSignin.configure({ webClientId: config.googleWebClientId });

/** Turns any failure after Supabase has a session into a SignInError, signing out again. */
async function finish(): Promise<MeResponse> {
  try {
    return await useSession.getState().completeSignIn();
  } catch (error) {
    await useSession.getState().signOut();
    if (error instanceof ApiError && error.code === 'web_only') throw new SignInError('webOnly');
    if (error instanceof ApiError && error.status === 403) throw new SignInError('notRegistered');
    if (error instanceof NetworkError) throw new SignInError('network');
    throw new SignInError('failed');
  }
}

/** Main way in. Returns null if the user closed the Google account picker. */
export async function signInWithGoogle(): Promise<MeResponse | null> {
  let idToken: string | null;
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (isCancelledResponse(response)) return null;
    idToken = response.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED || error.code === statusCodes.IN_PROGRESS) return null;
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new SignInError('playServices');
    }
    throw new SignInError('failed');
  }
  if (!idToken) throw new SignInError('failed');

  const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken });
  if (error) {
    // Let the person pick another account next time.
    await GoogleSignin.signOut().catch(() => undefined);
    // 403: the Before User Created hook refused an email that is not in admin data.
    if (error.status === 403) throw new SignInError('notRegistered');
    if (error.name === 'AuthRetryableFetchError') throw new SignInError('network');
    throw new SignInError('failed');
  }
  try {
    return await finish();
  } catch (e) {
    await GoogleSignin.signOut().catch(() => undefined);
    throw e;
  }
}

/** Backup step 1: always resolves with the same neutral reply (never reveals if a number exists). */
export async function requestCode(input: CodeRequest): Promise<CodeRequestResponse> {
  try {
    return await api('/auth/code/request', { method: 'POST', body: input, schema: codeRequestResponseSchema, auth: false });
  } catch (error) {
    throw toSignInError(error);
  }
}

/** Backup step 2: checks the code, stores the session, loads the profile. */
export async function verifyCode(input: CodeVerify): Promise<MeResponse> {
  let tokens;
  try {
    tokens = await api('/auth/code/verify', { method: 'POST', body: input, schema: sessionResponseSchema, auth: false });
  } catch (error) {
    throw toSignInError(error);
  }
  const { error } = await supabase.auth.setSession({ access_token: tokens.access_token, refresh_token: tokens.refresh_token });
  if (error) throw new SignInError('failed');
  return finish();
}

export async function signOutEverywhere(): Promise<void> {
  await GoogleSignin.signOut().catch(() => undefined);
  await useSession.getState().signOut();
}

function toSignInError(error: unknown): SignInError {
  if (error instanceof NetworkError) return new SignInError('network');
  if (error instanceof ApiError) {
    if (error.code === 'invalid_code') return new SignInError('wrongCode');
    if (error.status === 429) return new SignInError('tooMany');
  }
  return new SignInError('failed');
}
