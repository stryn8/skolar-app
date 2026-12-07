// Phase 5 placeholder: the teacher's "Today" screen replaces this in phase 7.
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/auth/session';
import { signOutEverywhere } from '@/auth/sign-in';
import { spacing } from '@/theme';
import { AppText, Button, HomeHeader, ProfilePanel } from '@/ui';

export default function TeacherHome() {
  const insets = useSafeAreaInsets();
  const me = useSession((s) => s.me);
  if (me?.role !== 'teacher') return null;

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + spacing.l, paddingBottom: insets.bottom + spacing.xl }]}>
      <HomeHeader name={me.name} />
      <ProfilePanel
        title="Dashboard"
        rows={[
          ['Name', me.name],
          ['Department', me.teacher.department],
        ]}
      />
      <AppText tone="muted">Today's classes will show here.</AppText>
      <Button variant="secondary" label="Sign out" onPress={() => void signOutEverywhere()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: spacing.page, gap: spacing.xl },
});
