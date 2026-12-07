import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSession } from '@/auth/session';
import { colors, fontFiles } from '@/theme';
import { ToastHost } from '@/ui';

// The splash stays until fonts are loaded and the saved sign-in session is restored
// (port spec), so the first screen drawn is already the right one.
void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true, duration: 300 });

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  const status = useSession((s) => s.status);
  const role = useSession((s) => s.me?.role);
  const ready = (fontsLoaded || fontError !== null) && status !== 'restoring';

  useEffect(() => {
    useSession
      .getState()
      .restore()
      .catch(() => useSession.setState({ status: 'signedOut', me: null }));
  }, []);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, animation: 'fade' }}>
        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signedIn' && role === 'student'}>
          <Stack.Screen name="student/index" />
        </Stack.Protected>
        <Stack.Protected guard={status === 'signedIn' && role === 'teacher'}>
          <Stack.Screen name="teacher/index" />
        </Stack.Protected>
        <Stack.Screen name="index" />
      </Stack>
      <ToastHost />
    </GestureHandlerRootView>
  );
}
