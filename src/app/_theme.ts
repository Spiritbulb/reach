import { TextStyle } from 'react-native';

// iOS system palette (light mode). Leave fontFamily unset everywhere —
// iOS resolves to San Francisco, Android to Roboto, automatically.
export const colors = {
  bg: '#0a0a0a', // systemGroupedBackground
  card: '#2a2a2a', // secondarySystemGroupedBackground
  label: '#efeeee',
  secondaryLabel: '#525256',
  tertiaryLabel: '#2d2d2e',
  separator: '#1e1e1e',
  tint: '#c0b143bf',
  action: '#d6bd3e',
  destructive: '#FF3B30',
  muted: '#6b6a6a'
};

type Scale = Record<string, TextStyle>;

export const type: Scale = {
  largeTitle: { fontSize: 34, fontWeight: '700', color: colors.label, letterSpacing: 0.35 },
  title: { fontSize: 22, fontWeight: '700', color: colors.label },
  headline: { fontSize: 17, fontWeight: '600', color: colors.label },
  body: { fontSize: 17, fontWeight: '400', color: colors.label },
  subhead: { fontSize: 15, fontWeight: '400', color: colors.secondaryLabel },
  footnote: { fontSize: 13, fontWeight: '400', color: colors.secondaryLabel },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.secondaryLabel,
    letterSpacing: 0.2,
  },

  // Kept for back-compat with the old theme's `display` role.
  display: { fontSize: 18, fontWeight: '700', color: colors.label },
};