import { ReachAPI } from '@/lib/reach';
import type { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';

/** After any shopper sign-in: load (and on first sign-in create) the profile, then go shopping. */
export async function enterShop(router: ReturnType<typeof useRouter>) {
  await ReachAPI.shopMe();
  await SecureStore.setItemAsync('reach_role', 'rch-customer');
  router.replace('/buy');
}
