// Sign-in (phase 5): Google first; emailed 6-digit code as the backup for students (reg no)
// and teachers (email). Layout and wording from docs/legacy-port-spec.md, section 2.
import { emailInputSchema, regNoSchema } from '@skolar/shared';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SignInError, requestCode, signInWithGoogle, verifyCode } from '@/auth/sign-in';
import { motion, spacing } from '@/theme';
import { AppText, Button, Card, CodeInput, OrDivider, SPLASH_WORDMARK_WIDTH, TextField, Wordmark, toast } from '@/ui';

type Who = 'student' | 'teacher';
type Step =
  | { kind: 'start' }
  | { kind: 'ask'; who: Who }
  | { kind: 'code'; who: Who; id: string; hint: string; sentAt: number };

const HEADER_WORDMARK_WIDTH = 124;
const RESEND_WAIT_S = 60;

// The rise from the splash plays once per app launch, not on every sign-out.
let introPlayed = false;

function showError(error: unknown) {
  toast(error instanceof SignInError ? error.message : 'Sign-in did not work. Try again.', { tone: 'error' });
}

export default function SignIn() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const [step, setStepRaw] = useState<Step>({ kind: 'start' });
  // Close the keyboard before a focused input unmounts; otherwise Fabric logs a
  // harmless "Unable to find viewState ... blur" error for the removed input.
  const setStep = (next: Step) => {
    Keyboard.dismiss();
    setStepRaw(next);
  };
  const goHome = () => {
    Keyboard.dismiss();
    router.replace('/');
  };
  const [busy, setBusy] = useState<'google' | 'send' | 'verify' | null>(null);

  // ---- the one orchestrated moment: the wordmark rises from where the splash left it
  const playIntro = !introPlayed && !reduceMotion;
  const markRef = useRef<ComponentRef<typeof View>>(null);
  const lift = useSharedValue(0);
  const scale = useSharedValue(1);
  const markOpacity = useSharedValue(playIntro ? 0 : 1);
  const cardIn = useSharedValue(playIntro ? 0 : 1);

  const onMarkLayout = () => {
    if (!playIntro || introPlayed) return;
    introPlayed = true;
    markRef.current?.measureInWindow((_x, y, _w, h) => {
      const fromSplash = height / 2 - (y + h / 2);
      const ease = { duration: motion.entrance, easing: Easing.out(Easing.cubic) };
      lift.value = withSequence(withTiming(fromSplash, { duration: 0 }), withDelay(140, withTiming(0, ease)));
      scale.value = withSequence(
        withTiming(SPLASH_WORDMARK_WIDTH / HEADER_WORDMARK_WIDTH, { duration: 0 }),
        withDelay(140, withTiming(1, ease)),
      );
      markOpacity.value = 1;
      cardIn.value = withDelay(140 + motion.entrance * 0.55, withTiming(1, { duration: motion.standard + 80 }));
    });
  };

  const markStyle = useAnimatedStyle(() => ({
    opacity: markOpacity.value,
    transform: [{ translateY: lift.value }, { scale: scale.value }],
  }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: cardIn.value,
    transform: [{ translateY: (1 - cardIn.value) * 16 }],
  }));

  // ---- actions
  async function google() {
    setBusy('google');
    try {
      if (await signInWithGoogle()) goHome();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(null);
    }
  }

  async function send(who: Who, id: string) {
    setBusy('send');
    try {
      const reply = await requestCode(who === 'student' ? { regNo: id } : { email: id });
      setStep({ kind: 'code', who, id, hint: reply.emailHint, sentAt: Date.now() });
    } catch (error) {
      showError(error);
    } finally {
      setBusy(null);
    }
  }

  async function verify(who: Who, id: string, code: string) {
    if (busy) return;
    setBusy('verify');
    try {
      await verifyCode(who === 'student' ? { regNo: id, code } : { email: id, code });
      goHome();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(null);
    }
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.flex}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.page, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View ref={markRef} onLayout={onMarkLayout} style={markStyle}>
          <Wordmark width={HEADER_WORDMARK_WIDTH} />
        </Animated.View>

        <Animated.View style={[styles.cardWrap, cardStyle]}>
          <Card>
            <Animated.View key={step.kind} entering={FadeIn.duration(motion.standard)} style={styles.stack}>
              {step.kind === 'start' && (
                <StartStep busy={busy} onGoogle={google} onPick={(who) => setStep({ kind: 'ask', who })} />
              )}
              {step.kind === 'ask' && (
                <AskStep
                  who={step.who}
                  busy={busy === 'send'}
                  onSend={(id) => send(step.who, id)}
                  onBack={() => setStep({ kind: 'start' })}
                />
              )}
              {step.kind === 'code' && (
                <CodeStep
                  step={step}
                  busy={busy}
                  onVerify={(code) => verify(step.who, step.id, code)}
                  onResend={() => send(step.who, step.id)}
                  onBack={() => setStep({ kind: 'ask', who: step.who })}
                />
              )}
            </Animated.View>
          </Card>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function StartStep({ busy, onGoogle, onPick }: { busy: string | null; onGoogle: () => void; onPick: (who: Who) => void }) {
  return (
    <>
      <StepHeading title="Sign in" hint="Use your registered Google account." />
      <Button variant="google" label="Continue with Google" loading={busy === 'google'} disabled={!!busy} onPress={onGoogle} />
      <OrDivider />
      <View style={styles.links}>
        <Button variant="link" label="Use registration number instead" disabled={!!busy} onPress={() => onPick('student')} />
        <Button variant="link" label="Teacher? Use email code" disabled={!!busy} onPress={() => onPick('teacher')} />
      </View>
    </>
  );
}

function AskStep({ who, busy, onSend, onBack }: { who: Who; busy: boolean; onSend: (id: string) => void; onBack: () => void }) {
  const [value, setValue] = useState('');
  const parsed = who === 'student' ? regNoSchema.safeParse(value) : emailInputSchema.safeParse(value);
  const submit = () => {
    if (parsed.success && !busy) onSend(parsed.data);
  };
  return (
    <>
      <StepHeading
        title="Sign in with a code"
        hint={
          who === 'student'
            ? "We'll email a 6-digit code to the address your college has on file."
            : "We'll email a 6-digit code to your college email."
        }
      />
      {who === 'student' ? (
        <TextField
          label="Enter your registration number"
          value={value}
          onChangeText={(t) => setValue(t.replace(/\s/g, ''))}
          keyboardType="number-pad"
          maxLength={10}
          autoFocus
          returnKeyType="send"
          onSubmitEditing={submit}
        />
      ) : (
        <TextField
          label="Enter your college email"
          value={value}
          onChangeText={setValue}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          autoFocus
          returnKeyType="send"
          onSubmitEditing={submit}
        />
      )}
      <Button label="Send code" loading={busy} disabled={!parsed.success} onPress={submit} />
      <View style={styles.after}>
        <Button variant="link" label="Back" disabled={busy} onPress={onBack} />
      </View>
    </>
  );
}

function CodeStep({
  step,
  busy,
  onVerify,
  onResend,
  onBack,
}: {
  step: Extract<Step, { kind: 'code' }>;
  busy: string | null;
  onVerify: (code: string) => void;
  onResend: () => void;
  onBack: () => void;
}) {
  const [code, setCode] = useState('');
  const wait = useCountdown(step.sentAt, RESEND_WAIT_S);
  const message =
    step.who === 'student'
      ? `If this number is registered, a 6-digit code was sent to the email on file (${step.hint}).`
      : `If this email is on file, a 6-digit code was sent to it (${step.hint}).`;

  return (
    <>
      <StepHeading title="Enter the code" hint={message} live />
      <CodeInput value={code} onChange={setCode} onComplete={onVerify} autoFocus />
      <Button label="Verify" loading={busy === 'verify'} disabled={code.length !== 6 || !!busy} onPress={() => onVerify(code)} />
      <View style={[styles.links, styles.after]}>
        <Button
          variant="link"
          label={wait > 0 ? `Resend code in ${wait} s` : 'Resend code'}
          disabled={wait > 0 || !!busy}
          onPress={() => {
            setCode('');
            onResend();
          }}
        />
        <Button variant="link" label="Back" disabled={!!busy} onPress={onBack} />
      </View>
    </>
  );
}

/** The same two-level header on every step: a heading and one line of help under it. */
function StepHeading({ title, hint, live }: { title: string; hint: string; live?: boolean }) {
  return (
    <View style={styles.heading}>
      <AppText variant="heading" accessibilityRole="header" style={styles.center}>
        {title}
      </AppText>
      <AppText variant="small" tone="muted" style={styles.center} textBreakStrategy="balanced" accessibilityLiveRegion={live ? 'polite' : undefined}>
        {hint}
      </AppText>
    </View>
  );
}

/** Seconds left until `seconds` have passed since `since`. */
function useCountdown(since: number, seconds: number): number {
  const left = () => Math.max(0, seconds - Math.floor((Date.now() - since) / 1000));
  const [value, setValue] = useState(left);
  useEffect(() => {
    setValue(left());
    const timer = setInterval(() => {
      const next = left();
      setValue(next);
      if (next === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [since]); // left() only reads `since` and `seconds`
  return value;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.xxl },
  cardWrap: { width: '100%', alignItems: 'center' },
  stack: { gap: spacing.l },
  // Heading block gets extra room below it, so it reads as the step's title, not a field label.
  heading: { gap: spacing.xs, marginBottom: spacing.s },
  center: { textAlign: 'center' },
  // The two other ways in sit as one group under the divider.
  links: { gap: spacing.s, marginTop: -spacing.xs },
  after: { marginTop: -spacing.xs },
});
