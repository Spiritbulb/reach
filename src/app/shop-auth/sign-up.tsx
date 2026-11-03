import { shopperSignUp } from '@/lib/shopper-auth';
import { Banner, Button, color, Field, haptic, space, Text } from '@/ui';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput } from 'react-native';
import { enterShop } from '@/lib/shop-session';

export default function ShopperSignUp() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const passwordError = password.length > 0 && password.length < 8 ? 'Use at least 8 characters.' : null;

  async function submit() {
    if (!emailOk || password.length < 8 || loading) return;
    setError(null);
    setLoading(true);
    try {
      const { signedIn } = await shopperSignUp(email, password);
      haptic.success();
      if (signedIn) await enterShop(router);
      else setCheckEmail(true);
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not create your account. Try again.');
    } finally {
      setLoading(false);
    }
  }

  if (checkEmail) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentContainerStyle={{ padding: space.lg }}>
        <Text variant="largeTitle">Check your email</Text>
        <Text variant="body" tone="secondary" style={{ marginTop: space.xs, marginBottom: space.xl }}>
          We sent a link to {email.trim()}. Open it to confirm your account, then sign in.
        </Text>
        <Button title="Back to sign in" onPress={() => router.replace('/shop-auth/sign-in')} />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.lg }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Text variant="largeTitle">Create your account</Text>
        <Text variant="body" tone="secondary" style={{ marginTop: space.xs, marginBottom: space.xl }}>
          One account for Reach and every mcloud store.
        </Text>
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
          autoComplete="new-password"
          secureTextEntry
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={submit}
          editable={!loading}
          error={passwordError}
        />
        {error ? <Banner tone="danger" icon="alert-circle" title="Couldn’t create your account" body={error} /> : null}
        <Button title="Create account" onPress={submit} loading={loading} disabled={!emailOk || password.length < 8} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
