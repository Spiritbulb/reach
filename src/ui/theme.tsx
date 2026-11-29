import { offlineStore } from '@/lib/offline/store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { dark, light, type Palette } from './palettes';

export type ThemePref = 'system' | 'dark' | 'light';
type Scheme = 'dark' | 'light';

// Not `c:`-prefixed, so clearResponses keeps it. A full sign-out (clearAll) resets it to System.
const PREF_KEY = 'pref:theme';
const isPref = (v: unknown): v is ThemePref => v === 'system' || v === 'dark' || v === 'light';

type ThemeValue = { pref: ThemePref; scheme: Scheme; colors: Palette; setPref: (p: ThemePref) => void };

const ThemeContext = createContext<ThemeValue>({ pref: 'system', scheme: 'dark', colors: dark, setPref: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [pref, setPrefState] = useState<ThemePref>('system');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let live = true;
    // offlineStore.get never throws; the timeout covers a database that never answers.
    const timer = setTimeout(() => live && setLoaded(true), 1500);
    offlineStore.get<ThemePref>(PREF_KEY).then((saved) => {
      if (!live) return;
      if (isPref(saved)) setPrefState(saved);
      setLoaded(true);
    });
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, []);

  const setPref = useCallback((p: ThemePref) => {
    setPrefState(p);
    void offlineStore.set(PREF_KEY, p);
  }, []);

  const scheme: Scheme = pref === 'system' ? (system === 'light' ? 'light' : 'dark') : pref;
  const value = useMemo<ThemeValue>(
    () => ({ pref, scheme, colors: scheme === 'dark' ? dark : light, setPref }),
    [pref, scheme, setPref],
  );

  // Hold the first render until the saved choice is read: the splash screen is still up, so a
  // stored "Light" never flashes dark first. The read is a single local query.
  if (!loaded) return null;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useColors(): Palette {
  return useContext(ThemeContext).colors;
}

export function useTheme(): { pref: ThemePref; scheme: Scheme; setPref: (p: ThemePref) => void } {
  const { pref, scheme, setPref } = useContext(ThemeContext);
  return { pref, scheme, setPref };
}

/**
 * Renders its children with the dark palette whatever the user's choice. For screens that sit on a
 * photo or the camera, where the surface is dark in both themes (the Landing hero, the QR scanner).
 */
export function DarkScope({ children }: { children: ReactNode }) {
  const outer = useContext(ThemeContext);
  const value = useMemo<ThemeValue>(() => ({ ...outer, scheme: 'dark', colors: dark }), [outer]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
