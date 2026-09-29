import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
SplashScreen.preventAutoHideAsync();
WebBrowser.maybeCompleteAuthSession();

import { getValidAccessToken, handleAuthCallbackUrl } from '@/lib/auth';
import * as Linking from 'expo-linking';
import * as SecureStore from 'expo-secure-store';
import { useEffect } from 'react';

export default function RootLayout() {
  const router = useRouter();

  useEffect(() => {
    const onUrl = async (url: string) => {
      if (!url.includes('auth-callback')) return;
      try {
        await handleAuthCallbackUrl(url);
        router.replace('/role-picker');
      } catch (e) {
        router.replace('/'); // back to Landing with whatever error state you show there
      }
    };

    Linking.getInitialURL().then((url) => {
      if (url) {
        onUrl(url); // came in via deep link (fresh auth callback)
      } else {
        checkExistingSession(); // normal cold open, no deep link
      }
    });
    const sub = Linking.addEventListener('url', ({ url }) => onUrl(url));
    return () => sub.remove();
  }, []);

  async function checkExistingSession() {
    const token = await getValidAccessToken();
    if (!token) return; // stay on Landing (index route)
    const role = await SecureStore.getItemAsync('reach_role');
    if (!role) return router.replace('/role-picker');
    router.replace(role === 'rch-vendor' ? '/deliver/dashboard' : '/buy');
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}