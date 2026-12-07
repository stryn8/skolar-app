import { Redirect } from 'expo-router';
import { useSession } from '@/auth/session';

/** The role from GET /me (admin data) decides the home screen. */
export default function Index() {
  const status = useSession((s) => s.status);
  const role = useSession((s) => s.me?.role);
  if (status !== 'signedIn' || !role) return <Redirect href="/sign-in" />;
  return <Redirect href={role === 'student' ? '/student' : '/teacher'} />;
}
