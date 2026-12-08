---
paths:
  - "apps/mobile/**"
---
# Mobile app rules (apps/mobile)

- Expo SDK 58 (React Native 0.88, strict TypeScript API: no deep imports from `react-native/Libraries/*`). Expo Router for navigation; many React Navigation APIs were removed from Expo Router in SDK 58, so do not port React Navigation code from the old repo.
- Development build only (`npx expo run:android`). Expo Go cannot run Google sign-in or push.
- Android package name: `com.skolar.app` (iOS bundle id the same). Changed on 2026-12-07 from `com.skolar`, which belongs to the owner's earlier Skolar app. Google OAuth Android client IDs and Firebase depend on it, so do not change it without asking.
- Splash: `expo-splash-screen` config plugin, background #0A0A0A, image `assets/splash/skolar-wordmark-1024.png`, imageWidth 250. Call `SplashScreen.preventAutoHideAsync()` at module scope; hide after the auth session and fonts are loaded. See docs/legacy-port-spec.md.
- Fonts: load Lexend weights with expo-font (files in assets/fonts). Font map: s = Lexend-Light, m = Lexend-Regular, md = Lexend-Medium, l = Lexend-Bold, xl = Lexend-ExtraBold.
- Theme tokens live in one file (`src/theme.ts`); never hard-code colours in screens.
- Toasts: one small in-app toast component (dark #1B1A1D, Lexend-Medium) used for all messages, including the attendance undo toast. Do not add react-native-snackbar.
- Animations: Reanimated (entering/layout animations, shared values). Do not add react-native-animatable.
- Rings: custom `Ring` component built on react-native-svg + Reanimated. Value shown with 2 decimals and "%". Colour by zone: green, amber, red.
- Data: TanStack Query for server data; Zustand only for small UI and session state. Never call Supabase tables directly.
- Offline: expo-sqlite is the source of truth for the teacher's sessions, student lists and marks in progress. Each change also inserts an outbox row with a unique idempotency key. One sync manager runs one sync at a time when the network is back; rows show "Pending sync" until the server confirms.
- Gestures: react-native-gesture-handler 3 hook API (`useTapGesture`, `useLongPressGesture`, `useExclusiveGestures`). Wrap the app in `GestureHandlerRootView`.
- Push: expo-notifications with the Expo push token (`getExpoPushTokenAsync({ projectId })`); register the token with `POST /devices` after sign-in. Android push needs FCM V1 credentials uploaded to Expo and `android.googleServicesFile` set.
- Student profile photos come from the API as signed Supabase Storage URLs; use a local placeholder when missing (no external image URLs).
