import * as Notifications from 'expo-notifications';
import { useCallback, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { registerForPush } from './push';

/**
 * For screens whose user should get pushes (vendor dashboard, admin home). Call `refresh()` when
 * the screen gains focus: with permission already granted it re-registers this device's token
 * (keeps the server row fresh); otherwise `off` turns true so the screen can show a banner whose
 * button calls `enable()`. `settingsHint` finishes the "Turn them on for Reach in Settings to …" alert.
 */
export function usePushPrompt(settingsHint: string) {
  const [off, setOff] = useState(false);

  const refresh = useCallback(async () => {
    const perm = await Notifications.getPermissionsAsync().catch(() => null);
    if (perm?.granted) {
      setOff(false);
      registerForPush();
    } else setOff(true);
  }, []);

  const enable = useCallback(async () => {
    const result = await registerForPush();
    if (result === 'ok') setOff(false);
    else if (result === 'error') Alert.alert('Couldn’t finish setting up', 'Notifications are allowed, but we couldn’t register this phone. Check your connection and try again.');
    else Alert.alert('Notifications are off', `Turn them on for Reach in Settings to ${settingsHint}.`, [{ text: 'Not now', style: 'cancel' }, { text: 'Open Settings', onPress: () => Linking.openSettings() }]);
  }, [settingsHint]);

  return { off, refresh, enable };
}
