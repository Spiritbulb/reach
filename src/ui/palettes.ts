// Reach colour palettes. Import-free (no react-native) so Node tests can load it; tokens.ts re-exports.
// Dark follows Apple's dark system colours with Reach's gold as the single accent. Secondary text is
// #9a9aa0 on #000: about 7:1, readable outdoors. Light keeps the same keys; its gold is darkened so
// text and icons in the accent reach 4.5:1 on white (see contrast.test.ts).
export const dark = {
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

export type Palette = { [K in keyof typeof dark]: string };

export const light: Palette = {
  bg: '#f2f2f7',
  surface: '#ffffff',
  surfaceRaised: '#e5e5ea',
  label: '#000000',
  secondary: '#6c6c70',
  tertiary: '#8e8e93',
  separator: 'rgba(0,0,0,0.12)',
  tint: '#8a7200', // darkened gold: 4.68:1 on white
  onTint: '#1a1500',
  tintSoft: 'rgba(138,114,0,0.14)',
  danger: '#d70015',
  dangerSoft: 'rgba(215,0,21,0.14)',
  success: '#248a3d',
  successSoft: 'rgba(36,138,61,0.14)',
  warning: '#c93400',
  warningSoft: 'rgba(201,52,0,0.14)',
};
