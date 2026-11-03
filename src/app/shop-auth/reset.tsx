import { shopperResetPassword } from '@/lib/shopper-auth';
import { Button, color, Field, haptic, space, Text } from '@/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';

export default function ShopperReset() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit() {
    if (!email.trim() || loading) return;
    setError(null);
    setLoading(true);
    try {
      await shopperResetPassword(email);
      haptic.success();
      setSent(true);
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not send the email. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentContainerStyle={{ padding: space.lg }} keyboardShouldPersistTaps="handled">
      <Text variant="largeTitle">Reset password</Text>
      {sent ? (
        <>
          <Text variant="body" tone="secondary" style={{ marginTop: space.xs, marginBottom: space.xl }}>
            If {email.trim()} has an account, we sent it a link to choose a new password.
          </Text>
          <Button title="Done" onPress={() => router.back()} />
        </>
      ) : (
        <>
          <Text variant="body" tone="secondary" style={{ marginTop: space.xs, marginBottom: space.xl }}>
            We’ll email you a link to choose a new password.
          </Text>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="send"
            onSubmitEditing={submit}
            error={error}
          />
          <Button title="Send link" onPress={submit} loading={loading} disabled={!email.trim()} />
        </>
      )}
    </ScrollView>
  );
}
