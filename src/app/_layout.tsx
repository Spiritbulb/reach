import { SyncAgent } from '@/components/sync-agent';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider, useRootNavigationState, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import * as WebBrowser from 'expo-web-browser';
import { ThemeProvider, useColors, useTheme } from '@/ui/theme';
SplashScreen.preventAutoHideAsync();
WebBrowser.maybeCompleteAuthSession();

import UpdateModal from '@/components/update-modal';
import { getSession, getValidAccessToken } from '@/lib/auth';
import { hasStoredShopperSession } from '@/lib/shopper-auth';
import { ROLE_ROUTES } from '@/lib/role';
import { useNav } from '@/ui/nav';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useMemo, useState } from 'react';

// resolves to `fallback` if the promise takes longer than `ms`
const withTimeout = <T, F>(p: Promise<T>, ms: number, fallback: F): Promise<T | F> =>
  Promise.race([p, new Promise<F>((resolve) => setTimeout(() => resolve(fallback), ms))]);

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootNavigator />
    </ThemeProvider>
  );
}

function RootNavigator() {
  const colors = useColors();
  const { stackScreen } = useNav();
  const { scheme } = useTheme();
  // Re-skin the navigation container in place; the navigator is never keyed on the scheme, so a
  // switch redraws without dropping the person back to the first screen.
  const navTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, background: colors.bg, card: colors.bg, text: colors.label, border: colors.separator, primary: colors.tint },
    };
  }, [scheme, colors]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {});
  }, [colors.bg]);

  const router = useRouter();
  const navState = useRootNavigationState();
  const ready = !!navState?.key; // Stack has mounted, safe to redirect
  const [routed, setRouted] = useState(false); // the first screen has been chosen

  useEffect(() => {
    if (!ready) return;

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      SplashScreen.hideAsync();
      setRouted(true);
    };

    // safety net: a hung request can never lock users out
    const safety = setTimeout(finish, 4000);

    async function checkExistingSession() {
      try {
        // Where to open is decided from what is saved on the phone, so the app opens offline too.
        // A signed-in shopper (Supabase) goes straight to the shop.
        if (await hasStoredShopperSession()) {
          if (!done) router.replace('/buy' as never);
          return;
        }
        if (!(await getSession()) || done) return; // never signed in: stay on Landing

        // Only a definite "signed out" from the server keeps them on Landing. Offline, slow, or a
        // server hiccup (throws or times out) opens the app on its saved data instead.
        const token = await withTimeout(getValidAccessToken().catch(() => 'offline' as const), 3500, 'offline' as const);
        if (token === null || done) return;
        const role = await SecureStore.getItemAsync('reach_role');
        if (done) return;
        router.replace(((role && ROLE_ROUTES[role]) || '/role-picker') as never);
      } catch {
        // unreadable storage: fall through to Landing
      }
    }

    (async () => {
      try {
        // A reach://auth-callback launch (Android killed the app mid-sign-in) carries a ticket we
        // cannot redeem without the in-memory PKCE verifier: open normally, which lands on Landing.
        await checkExistingSession();
      } catch {
        // fall through to Landing
      } finally {
        finish(); // always runs, so no more stuck splash
      }
    })();

    return () => {
      clearTimeout(safety);
    };
  }, [ready]);

  return (
    <NavThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ ...stackScreen, headerShown: false }} />
      <SyncAgent ready={routed} />
      <UpdateModal />
    </NavThemeProvider>
  );
}
