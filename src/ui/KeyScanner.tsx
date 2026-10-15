import { extractStoreKey } from '@/lib/storeKey';
import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, color, haptic, radius, space, Text } from './index';

/** Full-screen QR scanner for store keys. Calls onKey once with the key found, then closes. */
export function KeyScanner({ visible, onClose, onKey }: { visible: boolean; onClose: () => void; onKey: (key: string) => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [hint, setHint] = useState<string | null>(null);
  const handled = useRef(false); // the scanner fires many times per second

  function onScanned({ data }: { data: string }) {
    if (handled.current) return;
    const key = extractStoreKey(data);
    if (!key) {
      setHint('That QR code isn’t a Reach store key.');
      return;
    }
    handled.current = true;
    haptic.success();
    onKey(key);
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose} onShow={() => { handled.current = false; setHint(null); }}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {permission?.granted ? (
          <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScanned} />
        ) : (
          <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl }}>
            <Ionicons name="camera-outline" size={48} color={color.secondary} />
            <Text variant="title2" style={{ marginTop: space.md, textAlign: 'center' }}>Camera access needed</Text>
            <Text variant="body" tone="secondary" style={{ marginTop: space.sm, textAlign: 'center' }}>
              Reach uses the camera only to read your store’s QR code.
            </Text>
            {permission?.canAskAgain === false ? (
              <Button title="Open Settings" onPress={() => Linking.openSettings()} style={{ marginTop: space.xl, alignSelf: 'stretch' }} />
            ) : (
              <Button title="Allow camera" onPress={requestPermission} style={{ marginTop: space.xl, alignSelf: 'stretch' }} />
            )}
          </SafeAreaView>
        )}

        {permission?.granted && (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
            <View style={{ width: 240, height: 240, borderRadius: radius.lg, borderWidth: 3, borderColor: color.tint }} />
            <Text variant="callout" style={{ marginTop: space.lg, textAlign: 'center', paddingHorizontal: space.xl }}>
              {hint ?? 'Point at the QR code on your store’s Reach page'}
            </Text>
          </View>
        )}

        <SafeAreaView edges={['top']} style={{ position: 'absolute', top: 0, right: 0 }}>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close scanner" hitSlop={10} style={{ padding: space.lg }}>
            <Ionicons name="close-circle" size={34} color="rgba(255,255,255,0.9)" />
          </Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  );
}
