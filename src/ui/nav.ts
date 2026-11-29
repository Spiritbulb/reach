import type { Stack } from 'expo-router';
import { useMemo, type ComponentProps } from 'react';
import { useColors } from './theme';

type NativeStackNavigationOptions = NonNullable<ComponentProps<typeof Stack>['screenOptions']> extends infer O
  ? O extends (...args: never[]) => infer R
    ? R
    : O
  : never;

// Shared native-stack options. iOS gets real large titles that collapse on scroll; Android falls back
// to a standard title bar. Backgrounds are opaque so content never slides under a bar unexpectedly.
// A hook, so the header and content colours follow the theme; callers never key a navigator on it.
export function useNav(): { stackScreen: NativeStackNavigationOptions; largeTitle: NativeStackNavigationOptions } {
  const color = useColors();
  return useMemo(() => {
    const stackScreen: NativeStackNavigationOptions = {
      headerStyle: { backgroundColor: color.bg },
      headerTintColor: color.tint,
      headerTitleStyle: { color: color.label },
      headerShadowVisible: false,
      contentStyle: { backgroundColor: color.bg },
    };
    const largeTitle: NativeStackNavigationOptions = {
      ...stackScreen,
      headerLargeTitle: true,
      headerLargeTitleShadowVisible: false,
      headerLargeStyle: { backgroundColor: color.bg },
      headerLargeTitleStyle: { color: color.label },
    };
    return { stackScreen, largeTitle };
  }, [color]);
}
