// Phase 5 placeholder: the student dashboard (rings, subjects) replaces this in phase 6.
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/auth/session';
import { signOutEverywhere } from '@/auth/sign-in';
import { spacing } from '@/theme';
import { AppText, Button, HomeHeader, ProfilePanel } from '@/ui';

export default function StudentHome() {
  const insets = useSafeAreaInsets();
  const me = useSession((s) => s.me);
  if (me?.role !== 'student') return null;

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + spacing.l, paddingBottom: insets.bottom + spacing.xl }]}>
      <HomeHeader name={me.name} />
      <ProfilePanel
        title="Dashboard"
        rows={[
          ['Name', me.name],
          ['Registration No', me.student.regNo],
          ['Branch', me.student.branch],
          ['Semester', String(me.student.semester)],
        ]}
      />
      <AppText tone="muted">Your subjects and attendance will show here.</AppText>
      <Button variant="secondary" label="Sign out" onPress={() => void signOutEverywhere()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: spacing.page, gap: spacing.xl },
});
