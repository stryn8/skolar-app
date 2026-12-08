// Sends saved notifications to phones through the Expo push service, after the database
// transaction has committed. A push failure never fails the main request (api rules):
// errors are logged and dropped. With no registered devices nothing is sent, so this is
// harmless until the app has an Expo projectId and FCM credentials.

export interface PushNote {
  studentId?: string;
  teacherId?: string;
  title: string;
  body: string;
  data: Record<string, string>;
}

/** Fire and forget: the promise never rejects, so callers need not wait for it. */
export type Pusher = (notes: PushNote[]) => Promise<void>;

export interface DeviceTokens {
  tokensFor(recipients: { studentIds: string[]; teacherIds: string[] }): Promise<Array<{ token: string; studentId: string | null; teacherId: string | null }>>;
  /** Called with tokens Expo says are no longer registered. */
  forget(tokens: string[]): Promise<void>;
}

export interface ExpoPushOptions {
  devices: DeviceTokens;
  /** Optional: only needed when "enhanced push security" is on for the Expo project. */
  accessToken?: string;
  fetch?: typeof fetch;
  log?: (message: string, err?: unknown) => void;
}

const URL = 'https://exp.host/--/api/v2/push/send';
/** Expo accepts at most 100 messages per request. */
const CHUNK = 100;

interface Ticket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

export function expoPusher(opts: ExpoPushOptions): Pusher {
  const doFetch = opts.fetch ?? fetch;
  const log = opts.log ?? ((m, e) => console.warn(`[push] ${m}`, e ?? ''));

  async function send(notes: PushNote[]): Promise<void> {
    const studentIds = [...new Set(notes.flatMap((n) => (n.studentId ? [n.studentId] : [])))];
    const teacherIds = [...new Set(notes.flatMap((n) => (n.teacherId ? [n.teacherId] : [])))];
    if (studentIds.length + teacherIds.length === 0) return;
    const devices = await opts.devices.tokensFor({ studentIds, teacherIds });
    if (devices.length === 0) return;

    const messages = notes.flatMap((n) =>
      devices
        .filter((d) => (n.studentId ? d.studentId === n.studentId : d.teacherId === n.teacherId))
        .map((d) => ({ to: d.token, title: n.title, body: n.body, data: n.data, sound: 'default' as const })),
    );
    const gone: string[] = [];
    for (let i = 0; i < messages.length; i += CHUNK) {
      const chunk = messages.slice(i, i + CHUNK);
      const res = await doFetch(URL, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          ...(opts.accessToken ? { authorization: `Bearer ${opts.accessToken}` } : {}),
        },
        body: JSON.stringify(chunk),
      });
      if (!res.ok) {
        log(`Expo push answered ${res.status}`);
        continue;
      }
      const { data } = (await res.json()) as { data?: Ticket[] };
      data?.forEach((t, j) => {
        if (t.status === 'error' && t.details?.error === 'DeviceNotRegistered') gone.push(chunk[j]!.to);
        else if (t.status === 'error') log(`Expo refused a message: ${t.message ?? 'unknown error'}`);
      });
    }
    if (gone.length > 0) await opts.devices.forget(gone);
  }

  return (notes) => send(notes).catch((err: unknown) => log('Could not send push messages', err));
}
