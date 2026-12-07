import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { startSync } from '@/offline/sync';
import { colors } from '@/theme';

export default function TeacherLayout() {
  // One sync manager for the signed-in teacher: uploads saved marks now, on return and on reconnect.
  useEffect(() => startSync(), []);
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background }, animation: 'slide_from_right' }} />
  );
}
