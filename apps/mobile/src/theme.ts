import type { Zone } from '@skolar/shared';
import type { TextStyle } from 'react-native';

/**
 * Skolar design tokens. Every colour, font, size and timing lives here; screens and
 * components never hard-code them. Base palette from CLAUDE.md and the old app.
 */
export const colors = {
  /** Page background (ink). */
  background: '#0A0A0A',
  /** Cards, borders, toasts (slate). */
  surface: '#1B1A1D',
  /** Brand green: primary actions, focus, "green" zone. */
  primary: '#22B455',
  /** Pressed primary button. */
  primaryPressed: '#1C9A48',
  amber: '#F59E0B',
  red: '#BF0000',
  text: '#FFFFFF',
  /** Secondary text and inactive icons (4.6:1 on the background). */
  muted: '#797D81',
  /** "OR" divider, from the old login screen. */
  dividerLine: '#CCCCCC',
  dividerText: '#888888',
  /** Google button, dark theme from Google's sign-in branding guide: fill, 1 px stroke, text. */
  google: '#131314',
  googlePressed: '#1F1F21',
  googleStroke: 'rgba(142,145,143,0.4)',
  googleText: '#E3E3E3',
  /** Absent row on the attendance sheet. */
  redTint: 'rgba(191,0,0,0.12)',
  /** Android press ripple over filled buttons. */
  ripple: 'rgba(255,255,255,0.12)',
} as const;

export const zoneColors: Readonly<Record<Zone, string>> = {
  green: colors.primary,
  amber: colors.amber,
  red: colors.red,
};

/** Font map from the old app: s, m, md, l, xl. Lexend is the only family. */
export const fonts = {
  s: 'Lexend-Light',
  m: 'Lexend-Regular',
  md: 'Lexend-Medium',
  l: 'Lexend-Bold',
  xl: 'Lexend-ExtraBold',
} as const;

export const fontFiles = {
  [fonts.s]: require('../assets/fonts/Lexend-Light.ttf'),
  [fonts.m]: require('../assets/fonts/Lexend-Regular.ttf'),
  [fonts.md]: require('../assets/fonts/Lexend-Medium.ttf'),
  [fonts.l]: require('../assets/fonts/Lexend-Bold.ttf'),
  [fonts.xl]: require('../assets/fonts/Lexend-ExtraBold.ttf'),
};

/**
 * Type scale (about 1.25 steps). Sizes from the port spec: 14 labels, 16 body and buttons,
 * 20 to 22 headings, 25 the student's name. Lexend is wide, so line heights stay generous.
 */
export const type = {
  display: { fontFamily: fonts.m, fontSize: 32, lineHeight: 40 },
  name: { fontFamily: fonts.m, fontSize: 25, lineHeight: 32 },
  title: { fontFamily: fonts.m, fontSize: 22, lineHeight: 28 },
  /** Subject name on a subject card. */
  subtitle: { fontFamily: fonts.m, fontSize: 20, lineHeight: 26 },
  /** Step heading inside the sign-in card. */
  heading: { fontFamily: fonts.md, fontSize: 19, lineHeight: 26 },
  body: { fontFamily: fonts.m, fontSize: 16, lineHeight: 24 },
  bodyLight: { fontFamily: fonts.s, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: fonts.md, fontSize: 14, lineHeight: 20 },
  /** Helper text under a heading. */
  small: { fontFamily: fonts.m, fontSize: 14, lineHeight: 21 },
  button: { fontFamily: fonts.md, fontSize: 16, lineHeight: 20 },
  caption: { fontFamily: fonts.m, fontSize: 13, lineHeight: 18 },
  code: { fontFamily: fonts.md, fontSize: 24, lineHeight: 30 },
} as const satisfies Record<string, TextStyle>;
export type TypeVariant = keyof typeof type;

export const spacing = {
  page: 16,
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 24,
  xxl: 32,
} as const;

/** Radii by role, not one radius for everything. */
export const radii = {
  /** Inputs, buttons, code cells, toasts. */
  control: 8,
  /** The login card. */
  card: 12,
  /** Dashboard panels and subject cards. */
  panel: 16,
} as const;

export const borders = {
  /** Cards, inputs and panels: 2 px slate, as in the old app. */
  width: 2,
} as const;

/** Durations in ms. Motion only answers the user, except the one splash-to-login moment. */
export const motion = {
  quick: 160,
  standard: 240,
  /** Wordmark rising from the splash position into the login header. */
  entrance: 560,
  toastMs: 4000,
  toastLongMs: 6500,
  /** Attendance rings fill from 0 to their value (fixed, port spec). */
  ring: 1200,
} as const;

/** Smallest touch target (Android guidance: 48 dp). */
export const touchTarget = 48;

/** The login card: 85% of the screen, never wider than this. */
export const cardMaxWidth = 420;
