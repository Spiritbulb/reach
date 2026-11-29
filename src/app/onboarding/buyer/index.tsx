import { getValidAccessToken } from '@/lib/auth';
import { normalizeKenyanPhone } from '@/lib/phone';
import { Button, Field, space, Text, useColors } from '@/ui';
import { useNav } from '@/ui/nav';
import { Stack, useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput } from 'react-native';

const MCLOUD_ORIGIN = 'https://mcloud.co.ke';

export default function BuyerOnboarding() {
  const color = useColors();
  const { stackScreen } = useNav();
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const phoneRef = useRef<TextInput>(null);

  const phoneNorm = normalizeKenyanPhone(phone);
  const phoneError = phone.length > 3 && !phoneNorm ? 'Enter a valid M-Pesa number, like 0712 345 678.' : null;
  const canSubmit = name.trim().length > 1 && !!phoneNorm && !saving;

  async function submit() {
    if (!canSubmit) return;
    setError(null);
    setSaving(true);
    try {
      const token = await getValidAccessToken();
      if (!token) {
        setError('Session expired. Please sign in again.');
        return;
      }
      const res = await fetch(`${MCLOUD_ORIGIN}/api/mobile/reach/confirm-buyer`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), mpesaPhone: phoneNorm }),
      });
      if (res.status === 409) {
        setError('This account is already registered as a seller. Use a different account to shop.');
        return;
      }
      if (!res.ok) {
        setError('Something went wrong. Try again.');
        return;
      }
      await SecureStore.setItemAsync('reach_role', 'rch-customer');
      router.replace('/buy');
    } catch {
      setError('Could not reach Reach. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ ...stackScreen, headerShown: true, title: '', headerBackTitle: 'Back' }} />
      <ScrollView contentContainerStyle={{ padding: space.lg }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Text variant="largeTitle">Almost there</Text>
        <Text variant="body" tone="secondary" style={{ marginTop: space.xs, marginBottom: space.xl }}>
          Tell us who’s shopping. Your M-Pesa number is the one we send payment requests to.
        </Text>

        <Field
          label="Your name"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          onSubmitEditing={() => phoneRef.current?.focus()}
        />
        <Field
          ref={phoneRef}
          label="M-Pesa number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          returnKeyType="done"
          onSubmitEditing={submit}
          error={phoneError}
        />

        {error ? <Text variant="footnote" tone="danger" style={{ marginBottom: space.md }}>{error}</Text> : null}
        <Button title="Continue" onPress={submit} loading={saving} disabled={!canSubmit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
