import { getSession, signInWithSpiritbulb, signInWithSpecialAccess } from '@/lib/auth';
import { hasStoredShopperSession } from '@/lib/shopper-auth';
import { Lotus } from '@/ui/Lotus';
import { Button, DarkScope, Field, space, Text, useColors } from '@/ui';
import { Image as ExpoImage } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// The hero is a photo under a dark scrim and the logo is white, so Landing is dark in both themes.
// The status bar entry only while focused: React Native keeps the most recently mounted one in
// force, so an always-mounted entry here would stay light on screens pushed above Landing.
export default function Landing() {
  const focused = useIsFocused();
  return (
    <DarkScope>
      {focused && <StatusBar style="light" />}
      <LandingScreen />
    </DarkScope>
  );
}

function LandingScreen() {
  const color = useColors();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [specialAccessOpen, setSpecialAccessOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [checking, setChecking] = useState(true);

  // Runs on every focus, not just mount: if Landing is still in the back stack (hardware back,
  // swipe back) a signed-in user must be sent onward, never shown the login screen.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      Promise.all([hasStoredShopperSession(), getSession()])
        .then(([shopper, s]) => {
          if (!active) return;
          if (shopper) {
            setChecking(true);
            router.replace('/buy');
          } else if (s) {
            setChecking(true);
            router.replace('/role-picker');
          } else {
            setChecking(false);
            SplashScreen.hideAsync(); // only reveal landing for logged-out users
          }
        })
        .catch(() => {
          if (!active) return;
          setChecking(false);
          SplashScreen.hideAsync();
        });
      return () => {
        active = false;
      };
    }, [router]),
  );

  if (checking) return null;

  async function onContinue() {
    setError(null);
    setLoading(true);
    try {
      const session = await signInWithSpiritbulb();
      if (session) router.replace('/role-picker'); // null: they closed the browser, show nothing
    } catch (e: unknown) {
      Alert.alert('Sign-in', e instanceof Error ? e.message : "Couldn't finish signing in. Try again.");
    } finally {
      setLoading(false);
    }
  }

  async function onSpecialAccessSignIn() {
    if (!email.trim() || !password || loading) return;
    setError(null);
    setLoading(true);
    try {
      await signInWithSpecialAccess(email, password);
      router.replace('/role-picker');
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Your email or password is incorrect.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <ExpoImage source={require('@/assets/images/hero-bg.jpg')} contentFit="cover" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.45)' }]} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" bounces={false}>
            <View style={styles.top}>
              <Image source={require('@/assets/images/logo.png')} resizeMode="contain" style={{ width: 180, height: 90 }} />
              <Text variant="title2" style={{ marginTop: space.lg, textAlign: 'center' }}>
                Shop nearby. Delivered.
              </Text>
            </View>

            <View style={styles.bottom}>
              {!specialAccessOpen ? (
                <>
                  <Button title="Start shopping" icon="bag-handle-outline" onPress={() => router.push('/shop-auth/sign-in')} disabled={loading} variant="light" />
                  <Button
                    title="Sign in with Spiritbulb"
                    leading={<Lotus size={22} />}
                    onPress={onContinue}
                    loading={loading}
                    style={{ marginTop: space.md }}
                  />
                  {error ? <Text variant="footnote" tone="danger" style={styles.error}>{error}</Text> : null}
                  <Pressable
                    accessibilityRole="button"
                    disabled={loading}
                    onPress={() => {
                      setError(null);
                      setSpecialAccessOpen(true);
                    }}
                    hitSlop={10}
                    style={styles.link}
                  >
                    <Text variant="subhead" tone="secondary">Have special access?</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text variant="title2" style={{ marginBottom: space.lg }}>Special access</Text>
                  <Field
                    label="Email"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    keyboardType="email-address"
                    textContentType="emailAddress"
                    editable={!loading}
                  />
                  <Field
                    label="Password"
                    value={password}
                    onChangeText={setPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="current-password"
                    secureTextEntry
                    textContentType="password"
                    returnKeyType="go"
                    editable={!loading}
                    onSubmitEditing={onSpecialAccessSignIn}
                    error={error}
                  />
                  <Button title="Sign in" onPress={onSpecialAccessSignIn} loading={loading} disabled={!email.trim() || !password} />
                  <Pressable
                    accessibilityRole="button"
                    disabled={loading}
                    onPress={() => {
                      setEmail('');
                      setPassword('');
                      setError(null);
                      setSpecialAccessOpen(false);
                    }}
                    hitSlop={10}
                    style={styles.link}
                  >
                    <Text variant="subhead" tone="secondary">Back</Text>
                  </Pressable>
                </>
              )}
            </View>
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'space-between', padding: space.xl },
  top: { alignItems: 'center', paddingTop: space.xxl },
  bottom: { paddingBottom: space.lg },
  error: { textAlign: 'center', marginTop: space.md },
  hint: { textAlign: 'center', marginTop: space.sm },
  link: { alignSelf: 'center', marginTop: space.lg, minHeight: 44, justifyContent: 'center' },
});
