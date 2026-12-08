import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/auth/session';
import { signOutEverywhere } from '@/auth/sign-in';
import { spacing } from '@/theme';
import { AppText, Button, ProfilePanel, useTabBarSpace } from '@/ui';

export default function StudentProfile() {
  const insets = useSafeAreaInsets();
  const me = useSession((s) => s.me);
  const tabSpace = useTabBarSpace();
  if (me?.role !== 'student') return null;
  return (
    <View style={styles.flex}>
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + spacing.l, paddingBottom: tabSpace }]}>
        <AppText variant="title" accessibilityRole="header">
          Profile
        </AppText>
        <ProfilePanel
          title={me.name}
          rows={[
            ['Registration No', me.student.regNo],
            ['Branch', me.student.branch],
            ['Semester', String(me.student.semester)],
            ['Email', me.emailHint],
          ]}
        />
        <Button variant="secondary" label="Sign out" onPress={() => void signOutEverywhere()} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingHorizontal: spacing.page, gap: spacing.xl },
});
