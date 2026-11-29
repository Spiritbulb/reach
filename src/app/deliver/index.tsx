import { ReachAPI, CourierSession } from '@/lib/reach';
import { extractStoreKey } from '@/lib/storeKey';
import { Button, Field, haptic, space, Text, useColors } from '@/ui';
import { KeyScanner } from '@/ui/KeyScanner';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

const SESSION_KEY = 'reach_courier_session';

export default function StoreKeyGate() {
  const color = useColors();
  const router = useRouter();
  const [key, setKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync(SESSION_KEY).then((raw) => {
      if (raw) router.replace('/deliver/orders');
    });
  }, [router]);

  async function join(candidate: string) {
    const k = extractStoreKey(candidate) ?? candidate.trim().toUpperCase();
    if (!k) return;
    setChecking(true);
    setError(null);
    try {
      // Joining records this account as the store's vendor; revoking the key later ends it.
      const vendor = await ReachAPI.joinStore(k);
      const session: CourierSession = { vendorId: vendor.id, vendorName: vendor.name, label: vendor.name };
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
      await SecureStore.setItemAsync('reach_role', 'rch-vendor');
      haptic.success();
      router.replace('/deliver/orders');
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not check that key. Try again.');
    } finally {
      setChecking(false);
    }
  }

  async function paste() {
    const text = await Clipboard.getStringAsync().catch(() => '');
    const found = extractStoreKey(text);
    if (found) {
      setKey(found);
      setError(null);
    } else {
      setError('There’s no store key on your clipboard. Copy it from your store’s Reach page first.');
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.lg }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Text variant="largeTitle">Open your store</Text>
        <Text variant="body" tone="secondary" style={{ marginTop: space.xs, marginBottom: space.xl }}>
          Enter the store key from your store’s Reach page, or scan its QR code.
        </Text>

        <Button title="Scan QR code" icon="qr-code" onPress={() => setScanning(true)} variant="secondary" style={{ marginBottom: space.xl }} />

        <Field
          label="Store key"
          value={key}
          onChangeText={(v) => {
            setKey(v.toUpperCase());
            if (error) setError(null);
          }}
          placeholder="RCH-XXXX-XXXX-XXXX"
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          returnKeyType="go"
          onSubmitEditing={() => join(key)}
          style={{ fontVariant: ['tabular-nums'], letterSpacing: 1 }}
          error={error}
        />

        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Button title="Paste" icon="clipboard-outline" variant="secondary" onPress={paste} style={{ flex: 1 }} />
          <Button title="Open store" onPress={() => join(key)} loading={checking} disabled={key.trim().length < 4} style={{ flex: 2 }} />
        </View>

        <Text variant="footnote" tone="secondary" style={{ marginTop: space.xl, textAlign: 'center' }}>
          Don’t have a key? Ask the store owner to create one under Reach on their store dashboard.
        </Text>
      </ScrollView>

      <KeyScanner
        visible={scanning}
        onClose={() => setScanning(false)}
        onKey={(k) => {
          setKey(k);
          join(k);
        }}
      />
    </KeyboardAvoidingView>
  );
}
