import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';
import { AppState, Modal, Pressable, Text, View } from 'react-native';
import { useColors } from '@/ui';

// set force={true} for critical fixes to hide the "Later" button
export default function UpdateModal({ force = false }: { force?: boolean }) {
  const c = useColors();
  const { isUpdatePending } = Updates.useUpdates();
  const [dismissed, setDismissed] = useState(false);

  // expo-updates only checks on launch, so also check when the app comes back to the foreground
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;

    const check = async () => {
      try {
        const res = await Updates.checkForUpdateAsync();
        if (res.isAvailable) await Updates.fetchUpdateAsync();
      } catch {
        // offline or server hiccup, try again next time
      }
    };

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => sub.remove();
  }, []);

  const visible = isUpdatePending && (force || !dismissed);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => {}}>
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          padding: 24,
          backgroundColor: 'rgba(0,0,0,0.6)',
        }}
      >
        <View style={{ backgroundColor: c.surface, borderRadius: 16, padding: 20, gap: 12 }}>
          <Text style={{ fontSize: 18, fontWeight: '600', color: c.label }}>Update ready</Text>
          <Text style={{ color: c.label }}>
            {force
              ? 'We fixed something important. Restart to keep using the app.'
              : 'A new version is ready. Restart to get the latest fixes.'}
          </Text>
          <Pressable
            onPress={() => Updates.reloadAsync()}
            style={{ backgroundColor: c.tintFill, padding: 14, borderRadius: 10 }}
          >
            <Text style={{ color: c.onTint, textAlign: 'center' }}>Restart now</Text>
          </Pressable>
          {!force && (
            <Pressable onPress={() => setDismissed(true)} style={{ padding: 10 }}>
              <Text style={{ textAlign: 'center', color: c.tint }}>Later</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}