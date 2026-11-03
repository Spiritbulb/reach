import { enterShop } from '@/lib/shop-session';
import { shopperSignIn } from '@/lib/shopper-auth';
import { Banner, Button, color, Field, haptic, space, Text } from '@/ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput } from 'react-native';

export default function ShopperSignIn() {
  const router = useRouter();
  const { moved } = useLocalSearchParams<{ moved?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  async function submit() {
    if (!email.trim() || !password || loading) return;
    setError(null);
    setLoading(true);
    try {
      await shopperSignIn(email, password);
      haptic.success();
      await enterShop(router);
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not sign in. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.lg }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Text variant="largeTitle">Sign in to shop</Text>
        <Text variant="body" tone="secondary" style={{ marginTop: space.xs, marginBottom: space.xl }}>
          Use the same account as any mcloud store.
        </Text>

        {moved ? (
          <Banner
            tone="tint"
            icon="information-circle"
            title="Shopping now uses your email"
            body="Sign in or create an account with the email you used before, and your past orders come with you."
          />
        ) : null}

        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          editable={!loading}
        />
        <Field
          ref={passwordRef}
          label="Password"
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          secureTextEntry
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          editable={!loading}
          error={error}
        />
        <Button title="Sign in" onPress={submit} loading={loading} disabled={!email.trim() || !password} />
        <Button title="Create an account" variant="secondary" onPress={() => router.push('/shop-auth/sign-up')} style={{ marginTop: space.md }} />
        <Button title="Forgot password?" variant="plain" onPress={() => router.push({ pathname: '/shop-auth/reset', params: { email } })} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
