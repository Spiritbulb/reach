import { Stack, useRootNavigationState, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
SplashScreen.preventAutoHideAsync();
WebBrowser.maybeCompleteAuthSession();

import UpdateModal from '@/components/update-modal';
import { getValidAccessToken, handleAuthCallbackUrl } from '@/lib/auth';
import { getShopperAccessToken } from '@/lib/shopper-auth';
import { ROLE_ROUTES } from '@/lib/role';
import { stackScreen } from '@/ui/nav';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';

// resolves to null if the promise takes longer than `ms`
const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T | null> =>
  Promise.race([p, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);

export default function RootLayout() {
  const router = useRouter();
  const navState = useRootNavigationState();
  const ready = !!navState?.key; // Stack has mounted, safe to redirect

  useEffect(() => {
    if (!ready) return;

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      SplashScreen.hideAsync();
    };

    // safety net: a hung request can never lock users out
    const safety = setTimeout(finish, 4000);

    async function checkExistingSession() {
      try {
        // timeout is shorter than the splash safety net, so no late redirects
        // A signed-in shopper (Supabase) goes straight to the shop.
        const shopper = await withTimeout(getShopperAccessToken(), 3500);
        if (done) return;
        if (shopper) {
          router.replace('/buy' as never);
          return;
        }
        const token = await withTimeout(getValidAccessToken(), 3500);
        if (!token || done) return; // stay on Landing
        const role = await SecureStore.getItemAsync('reach_role');
        if (done) return;
        router.replace(((role && ROLE_ROUTES[role]) || '/role-picker') as never);
      } catch {
        // network hiccup, fall through to Landing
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
      <UpdateModal />
    </>
  );
}
