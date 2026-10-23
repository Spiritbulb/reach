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

export async function registerForPush(): Promise<PushResult> {
  try {
    if (!Device.isDevice) return 'error';

    // Android 13+ shows the permission prompt only once a channel exists.
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Orders and updates',
        importance: Notifications.AndroidImportance.HIGH,
        lightColor: '#d6bd3e',
      });
    }

    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return 'denied';

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    // /api/mobile/push-token is the shared endpoint; api() adds origin and bearer token.
    const res = await api<{ ok: boolean }>('/push-token', {
      method: 'POST',
      body: JSON.stringify({ token, platform: Platform.OS }),
    });
    return res.ok === true ? 'ok' : 'error';
  } catch {
    return 'error'; // offline or no FCM credentials yet: try again next time
  }
}
