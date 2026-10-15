// Design tokens for Reach. One place for colour, spacing, radius and type, so every screen reads as
// one app. The palette follows Apple's dark system colours (elevated surfaces get lighter, not darker)
// with Reach's gold as the single accent. Secondary text is #9a9aa0 on #000: about 7:1, readable
// outdoors (the old #525256 was 2.4:1).
import { Platform, TextStyle } from 'react-native';

export const color = {
  bg: '#000000', // screen background
  surface: '#1c1c1e', // grouped list rows, cards
  surfaceRaised: '#2c2c2e', // inputs, pressed rows, chips
  label: '#f2f2f7',
  secondary: '#9a9aa0',
  tertiary: '#636366',
  separator: 'rgba(255,255,255,0.12)',
  tint: '#d6bd3e', // Reach gold: actions and selection
  onTint: '#1a1500', // text on a gold fill
  tintSoft: 'rgba(214,189,62,0.16)',
  danger: '#ff453a',
  dangerSoft: 'rgba(255,69,58,0.16)',
  success: '#30d158',
  successSoft: 'rgba(48,209,88,0.16)',
  warning: '#ff9f0a',
  warningSoft: 'rgba(255,159,10,0.16)',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

// Dynamic-Type-style scale (iOS text styles). fontFamily is left unset: San Francisco on iOS, Roboto on Android.
export const font = {
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700', letterSpacing: 0.37 },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: 0.36 },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: 0.35 },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.41 },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400', letterSpacing: -0.41 },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400', letterSpacing: -0.32 },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: '400', letterSpacing: -0.24 },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400', letterSpacing: -0.08 },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  mono: { fontSize: 16, lineHeight: 22, fontWeight: '600', fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
} satisfies Record<string, TextStyle>;

export type FontVariant = keyof typeof font;

/** Minimum touch target (Apple HIG 44pt). */
export const HIT = 44;

export const kes = (n: number | string | null | undefined) => `KES ${Math.round(Number(n ?? 0)).toLocaleString('en-KE')}`;
