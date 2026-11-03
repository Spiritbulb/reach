import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable } from 'react-native';
import { signOut } from '@/lib/auth';
import { fetchMe } from '@/lib/role';
import { getShopperAccessToken } from '@/lib/shopper-auth';
import { color, HIT, haptic } from './index';

const SUPPORT_URL = 'https://wa.me/thatbush';

/** The "account" control in a screen header: support, switch what you are doing, and sign out. */
export function AccountButton() {
  const router = useRouter();
  // Only platform admins can move between roles (they hold the admin view plus their own role); for
  // everyone else the account has one Reach role, enforced by the server.
  const [isAdmin, setIsAdmin] = useState(false);
  // Shoppers (Supabase) have an account screen; sellers and admins (WorkOS) get the menu below.
  const [shopper, setShopper] = useState(false);
  useEffect(() => {
    getShopperAccessToken()
      .then((t) => {
        if (t) setShopper(true);
        else fetchMe().then((m) => setIsAdmin(m.isAdmin)).catch(() => {});
      })
      .catch(() => {});
  }, []);

  function open() {
    haptic.select();
    if (shopper) {
      router.push('/buy/account');
      return;
    }
    Alert.alert('Account', undefined, [
      { text: 'Contact support', onPress: () => Linking.openURL(SUPPORT_URL).catch(() => {}) },
      ...(isAdmin ? [{ text: 'Switch view', onPress: () => router.replace('/role-picker?switch=1') }] : []),
      {
        text: 'Sign out',
        style: 'destructive' as const,
        onPress: async () => {
          await signOut();
          router.replace('/');
        },
      },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  }

  return (
    <Pressable onPress={open} hitSlop={8} accessibilityRole="button" accessibilityLabel="Account" style={{ minWidth: HIT, minHeight: HIT, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="person-circle-outline" size={26} color={color.tint} />
    </Pressable>
  );
}
