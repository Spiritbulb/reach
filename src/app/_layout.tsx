import { SyncAgent } from '@/components/sync-agent';
import { Stack, useRootNavigationState, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
SplashScreen.preventAutoHideAsync();
WebBrowser.maybeCompleteAuthSession();

import UpdateModal from '@/components/update-modal';
import { getSession, getValidAccessToken, handleAuthCallbackUrl } from '@/lib/auth';
import { hasStoredShopperSession } from '@/lib/shopper-auth';
import { ROLE_ROUTES } from '@/lib/role';
import { stackScreen } from '@/ui/nav';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';

// resolves to `fallback` if the promise takes longer than `ms`
const withTimeout = <T, F>(p: Promise<T>, ms: number, fallback: F): Promise<T | F> =>
  Promise.race([p, new Promise<F>((resolve) => setTimeout(() => resolve(fallback), ms))]);

export default function RootLayout() {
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

    const onUrl = async (url: string) => {
      if (!url.includes('auth-callback')) return;
      try {
        await handleAuthCallbackUrl(url);
        router.replace('/role-picker');
      } catch {
        router.replace('/');
      } finally {
        finish();
      }
    };

    (async () => {
      try {
        const url = await Linking.getInitialURL();
        if (url && url.includes('auth-callback')) {
          await onUrl(url);
        } else {
          await checkExistingSession();
        }
      } catch {
        // fall through to Landing
      } finally {
        finish(); // always runs, so no more stuck splash
      }
    })();

    const sub = Linking.addEventListener('url', ({ url }) => onUrl(url));
    return () => {
      clearTimeout(safety);
      sub.remove();
    };
  }, [ready]);

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ ...stackScreen, headerShown: false }} />
      <SyncAgent ready={routed} />
      <UpdateModal />
    </>
  );
}
