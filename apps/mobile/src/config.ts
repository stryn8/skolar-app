// Public settings from apps/mobile/.env (EXPO_PUBLIC_* values are built into the app,
// so nothing secret may go here). Each must be read as `process.env.EXPO_PUBLIC_X`
// literally: Expo replaces those exact expressions at build time.

function need(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing ${name}. Add it to apps/mobile/.env (see .env.example) and restart Metro.`);
  return value;
}

export const config = {
  /** Skolar API. On the emulator, http://10.0.2.2:3001 reaches the computer's localhost. */
  apiUrl: need('EXPO_PUBLIC_API_URL', process.env.EXPO_PUBLIC_API_URL).replace(/\/+$/, ''),
  supabaseUrl: need('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL),
  supabasePublishableKey: need('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  /** Google Cloud *Web* client ID: Google puts it in the ID token's audience, which Supabase checks. */
  googleWebClientId: need('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID', process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID),
};
