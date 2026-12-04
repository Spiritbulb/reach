// Reach colour palettes. Import-free (no react-native) so Node tests can load it; tokens.ts re-exports.
// Dark follows Apple's dark system colours with Reach's gold as the single accent. Secondary text is
// #9a9aa0 on #000: about 7:1, readable outdoors. Light keeps the same keys but uses iOS blue as its accent;
// the accent and status colours are darkened so small (12 px) Pill/Banner text reaches 4.5:1 on its soft fill (see contrast.test.ts).
export const dark = {
  bg: '#000000', // screen background
  surface: '#1c1c1e', // grouped list rows, cards
  surfaceRaised: '#2c2c2e', // inputs, pressed rows, chips
  label: '#f2f2f7',
  secondary: '#9a9aa0',
  tertiary: '#636366',
  separator: 'rgba(255,255,255,0.12)',
  tint: '#d6bd3e', // Reach gold: actions and selection
  tintFill: '#d6bd3e', // gold as a FILL carrying onTint (buttons, badges); `tint` is for text and icons
  onTint: '#1a1500', // text on a gold fill
  tintSoft: 'rgba(214,189,62,0.16)',
  tintOnSoft: '#d6bd3e', // text on tintSoft (Pill/Banner); same as tint in dark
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
  secondary: '#5c5c61', // 5.30:1 on surfaceRaised, 4.59:1 on the darkest soft fill
  tertiary: '#8e8e93',
  separator: 'rgba(0,0,0,0.12)',
  tint: '#0066cc', // iOS blue, deepened: 5.57:1 on white (system #007aff is 4.02:1, too weak for text)
  tintFill: '#0066cc', // the same blue as a fill: white onTint on it is 5.57:1
  onTint: '#ffffff',
  tintSoft: 'rgba(0,122,255,0.14)', // system blue haze
  tintOnSoft: '#0055b3', // deeper blue for 12 px Pill/Banner text: 5.36:1 on tintSoft over bg (tint itself is 4.19:1)
  danger: '#bb0016',
  dangerSoft: 'rgba(187,0,22,0.14)',
  success: '#176b2d',
  successSoft: 'rgba(23,107,45,0.14)',
  warning: '#a82a00',
  warningSoft: 'rgba(168,42,0,0.14)',
};
