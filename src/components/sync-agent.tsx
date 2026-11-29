import { markAllStale } from '@/lib/offline/cache-policy';
import { emitDataChanged } from '@/lib/offline/events';
import { net, useOnline } from '@/lib/offline/net';
import { ensureChannels } from '@/lib/push'; // also sets how pushes show while the app is open
import { routeForPush } from '@/lib/push-route';
import { syncOutbox } from '@/lib/reach';
import { space, Text, useColors } from '@/ui';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Keeps the app in step with mcloud without polling:
 * - back online: send queued actions, then tell screens to reload;
 * - app brought to the front: send queued actions;
 * - a push arrives (new order, decision): saved data is stale, screens reload;
 * - a push is tapped: open the screen it is about.
 * `ready` is false until the root layout has finished choosing the first screen, so a tap that
 * launched the app is handled after that and is not overwritten by it.
 */
export function SyncAgent({ ready }: { ready: boolean }) {
  const router = useRouter();

  useEffect(() => {
    const refreshAll = () => {
      markAllStale();
      syncOutbox().finally(emitDataChanged);
    };
    ensureChannels();
    syncOutbox();
    const offNet = net.subscribe((online) => online && refreshAll());
    const app = AppState.addEventListener('change', (s) => s === 'active' && syncOutbox());
    const received = Notifications.addNotificationReceivedListener(() => {
      markAllStale();
      emitDataChanged();
    });
    return () => {
      offNet();
      app.remove();
      received.remove();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const open = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      Notifications.clearLastNotificationResponse(); // handle each tap once
      markAllStale(); // whatever the push is about changed on the server
      const path = routeForPush(response.notification.request.content.data);
      if (path) router.push(path as never);
    };
    open(Notifications.getLastNotificationResponse()); // the tap that launched the app, if any
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [ready, router]);

  return <OfflinePill />;
}

/** A small note above the bottom edge while offline, so saved data is never mistaken for live. */
function OfflinePill() {
  const color = useColors();
  const online = useOnline();
  const insets = useSafeAreaInsets();
  if (online) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + space.md, alignItems: 'center' }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.xs,
          paddingHorizontal: space.md,
          paddingVertical: space.xs,
          borderRadius: 999,
          backgroundColor: color.surfaceRaised,
        }}
      >
        <Ionicons name="cloud-offline-outline" size={14} color={color.secondary} />
        <Text variant="footnote" tone="secondary">Offline · showing saved info</Text>
      </View>
    </View>
  );
}
