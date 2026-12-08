import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/auth/session';
import { signOutEverywhere } from '@/auth/sign-in';
import { useSync } from '@/offline/sync';
import { spacing } from '@/theme';
import { AppText, BackHeader, Button, ProfilePanel, Sheet } from '@/ui';

export default function TeacherProfile() {
  const insets = useSafeAreaInsets();
  const me = useSession((s) => s.me);
  const unsent = useSync((s) => Object.values(s.waiting).reduce((a, b) => a + b, 0));
  const [confirm, setConfirm] = useState(false);
  if (me?.role !== 'teacher') return null;

  const signOut = () => (unsent > 0 ? setConfirm(true) : void signOutEverywhere());

  return (
    <View style={styles.flex}>
      <BackHeader title="Profile" />
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + spacing.xl }]}>
        <ProfilePanel
          title={me.name}
          rows={[
            ['Department', me.teacher.department],
            ['Email', me.emailHint],
          ]}
        />
        <View style={styles.actions}>
          <Button label="Enter marks" onPress={() => router.push('/teacher/marks')} />
          <Button variant="secondary" label="Sign out" onPress={signOut} />
        </View>
      </ScrollView>
      <Sheet visible={confirm} title="Sign out with unsent attendance?" onClose={() => setConfirm(false)}>
        <AppText>
          {unsent === 1 ? 'One save has' : `${unsent} saves have`} not reached Skolar yet. Signing out deletes {unsent === 1 ? 'it' : 'them'} from this phone. Connect to the internet first to keep {unsent === 1 ? 'it' : 'them'}.
        </AppText>
        <View style={styles.actions}>
          <Button variant="danger" label="Sign out anyway" onPress={() => void signOutEverywhere()} />
          <Button variant="secondary" label="Stay signed in" onPress={() => setConfirm(false)} />
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingHorizontal: spacing.page, gap: spacing.xl, paddingTop: spacing.s },
  actions: { gap: spacing.m },
});
