import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { api } from './api';

// Show notifications while the app is open too (a new order should not be silent).
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

/**
 * Asks for notification permission and registers this device's Expo push token with the server.
 * Call it at a moment that explains itself (after joining a store, after a first order), never at
 * launch. Never throws. 'denied' means the user refused permission (only then is Settings the fix);
 * 'error' means permission is fine but the token or server step failed (offline, no FCM credentials).
 */
export type PushResult = 'ok' | 'denied' | 'error';

/**
 * Android notification channels. The server picks one per push with `channelId`; a push for a
 * channel the phone doesn't have is dropped, so these are created on every launch, not only at
 * registration. Users can mute each one in system settings, so marketing never costs us order alerts.
 * Ids are permanent: Android keeps a channel's settings forever, rename only the `name`.
 */
export const CHANNELS = {
  default: 'default', // orders, payouts, listing decisions: anything someone must act on
  promotions: 'promotions', // feature news and offers
} as const;

export async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Promise.all([
    Notifications.setNotificationChannelAsync(CHANNELS.default, {
      name: 'Orders and updates',
      importance: Notifications.AndroidImportance.HIGH,
      lightColor: '#d6bd3e',
    }),
    Notifications.setNotificationChannelAsync(CHANNELS.promotions, {
      name: 'News and offers',
      description: 'New features and offers from Reach',
      importance: Notifications.AndroidImportance.DEFAULT, // in the shade, no heads-up banner
      lightColor: '#d6bd3e',
    }),
  ]).catch(() => {});
}

export async function registerForPush(): Promise<PushResult> {
  try {
    if (!Device.isDevice) return 'error';

    // Android 13+ shows the permission prompt only once a channel exists.
    await ensureChannels();

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return 'denied';

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    // /api/mobile/push-token is the shared endpoint; api() adds origin and bearer token.
    const res = await api<{ ok: boolean }>('/push-token', {
      method: 'POST',
      body: JSON.stringify({ token, platform: Platform.OS, app: 'reach' }),
    });
    return res.ok === true ? 'ok' : 'error';
  } catch {
    return 'error'; // offline or no FCM credentials yet: try again next time
  }
}
