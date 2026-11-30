import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { AppState, Modal, Pressable, Text, View } from 'react-native';
import { useUpdatePrompt } from '@/hooks/use-update-prompt';
import { useColors } from '@/ui';

// Downloads updates in the background. Routine ones apply on the next cold start (with a quiet row in
// Preferences); only an update published as critical (see app.config.ts) interrupts with this modal.
export default function UpdateModal() {
  const c = useColors();
  const prompt = useUpdatePrompt();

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

  const visible = prompt === 'modal';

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
          <Text style={{ color: c.label }}>We fixed something important. Restart to keep using the app.</Text>
          <Pressable
            onPress={() => Updates.reloadAsync()}
            style={{ backgroundColor: c.tintFill, padding: 14, borderRadius: 10 }}
          >
            <Text style={{ color: c.onTint, textAlign: 'center' }}>Restart now</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}