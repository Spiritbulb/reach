import Svg, { Path } from 'react-native-svg';
import PATHS from './lotus-paths.json';

// Brand colours, deliberately literal: the Spiritbulb product petals look the same in light and dark.
const PETALS = [
  { id: 'core', color: '#bd8e2d' },
  { id: 'nuru', color: '#14b8a6' },
  { id: 'reach', color: '#f5b700' },
  { id: 'mcloud', color: '#38b6ff' },
  { id: 'tufike', color: '#ff5d52' },
] as const;

/** The five-petal Spiritbulb lotus: outer shape in full colour, inner shape at 42%. */
export function Lotus({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * (990 / 1520)} viewBox="-10 255 1520 990" accessibilityLabel="Spiritbulb">
      {PETALS.map((p) => (
        <Path key={`${p.id}-outer`} d={PATHS[p.id].outer.d} fill={p.color} />
      ))}
      {PETALS.map((p) => (
        <Path key={`${p.id}-inner`} d={PATHS[p.id].inner.d} fill={p.color} opacity={0.42} />
      ))}
    </Svg>
  );
}
