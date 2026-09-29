import { getSession, signInWithGoogle, signInWithSpecialAccess } from '@/lib/auth';
import { Image as ExpoImage } from 'expo-image';
import { Link, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, type } from './_theme';

export default function Landing() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [specialAccessOpen, setSpecialAccessOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [checking, setChecking] = useState(true);

useEffect(() => {
  getSession()
    .then((s) => {
      if (s) {
        router.replace('/role-picker'); // picker route
      } else {
        setChecking(false);
        SplashScreen.hideAsync(); // only reveal landing for logged-out users
      }
    })
    .catch(() => {
      setChecking(false);
      SplashScreen.hideAsync();
    });
}, []);

if (checking) return null;

  async function onContinue() {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      router.replace('/role-picker');
    } catch (e: any) {
      if (e.message !== 'Sign-in was cancelled') {
        setError('Something went wrong. Try again.');
      }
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
    setError(
      e instanceof Error
        ? e.message
        : 'Your email or password is incorrect.',
    );
  } finally {
    setLoading(false);
  }
}

  return (
    <View style={styles.screen}>
      <ExpoImage
        source={require('@/assets/images/hero-bg.jpg')}
        contentFit="cover"
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      />
      <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
      <View style={styles.scrim} />
      <SafeAreaView style={styles.content} edges={['top', 'bottom']}>
        <View style={styles.top}>
          <Image
            source={require('@/assets/images/logo.png')}
            resizeMode="contain"
            style={{ width: 180, height: 90 }}
          />
        </View>

        <View style={styles.bottom}>
  {!specialAccessOpen ? (
    <>
      <Pressable
        style={({ pressed }) => [
          styles.googleBtn,
          (pressed || loading) && { opacity: 0.7 },
        ]}
        onPress={onContinue}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color={colors.label} />
        ) : (
          <>
            <Image
              source={require('@/assets/images/google-logo.webp')}
              resizeMode="contain"
              style={{ width: 18, height: 18 }}
            />
            <Text style={styles.googleBtnText}>Continue with Google</Text>
          </>
        )}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Have special access?"
        disabled={loading}
        onPress={() => {
          setError(null);
          setSpecialAccessOpen(true);
        }}
        style={({ pressed }) => [
          styles.specialAccessButton,
          (pressed || loading) && { opacity: 0.7 },
        ]}
      >
        <Text style={styles.specialAccessText}>
          Have special access?
        </Text>
      </Pressable>
    </>
  ) : (
    <>
      <Text style={styles.specialAccessHeading}>Special access</Text>

      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="Email address"
        placeholderTextColor={colors.label}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        keyboardType="email-address"
        inputMode="email"
        textContentType="emailAddress"
        editable={!loading}
        style={styles.specialAccessInput}
      />

      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder="Password"
        placeholderTextColor={colors.label}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        secureTextEntry
        textContentType="password"
        returnKeyType="go"
        editable={!loading}
        onSubmitEditing={onSpecialAccessSignIn}
        style={styles.specialAccessInput}
      />

      <Pressable
        style={({ pressed }) => [
          styles.googleBtn,
          (pressed || loading) && { opacity: 0.7 },
        ]}
        onPress={onSpecialAccessSignIn}
        disabled={loading || !email.trim() || !password}
      >
        {loading ? (
          <ActivityIndicator color={colors.label} />
        ) : (
          <Text style={styles.googleBtnText}>Sign in</Text>
        )}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back to Google sign-in"
        disabled={loading}
        onPress={() => {
          setEmail('');
          setPassword('');
          setError(null);
          setSpecialAccessOpen(false);
        }}
        style={({ pressed }) => [
          styles.specialAccessButton,
          (pressed || loading) && { opacity: 0.7 },
        ]}
      >
        <Text style={styles.specialAccessText}>
          Back to Google sign-in
        </Text>
      </Pressable>
    </>
  )}

  {error ? <Text style={styles.fieldError}>{error}</Text> : null}

  <Text style={styles.legal}>
    By continuing, you agree to our{' '}
    <Link href="https://spiritb.uk/terms" style={styles.link}>
      Terms
    </Link>{' '}
    &{' '}
    <Link href="https://spiritb.uk/privacy" style={styles.link}>
      Privacy Policy
    </Link>
    .
  </Text>
</View>
      </SafeAreaView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(10,10,10,0.55)',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
  },
  top: {
    alignItems: 'flex-start',
    paddingTop: 12,
  },
  hero: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    ...type.largeTitle,
    fontSize: 40,
    lineHeight: 46,
  },
  subtitle: {
    ...type.body,
    color: colors.secondaryLabel,
    marginTop: 10,
  },
  bottom: {
    bottom: 20,
    paddingBottom: 12,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.label,
    borderRadius: 16,
    paddingVertical: 17,
    width: '100%',
    gap: 10,
  },
  googleBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.bg,
  },
  fieldError: {
    color: colors.destructive,
    fontSize: 13,
    marginTop: 12,
    textAlign: 'center',
  },
  legal: {
    ...type.footnote,
    textAlign: 'center',
    marginTop: 16,
    color: colors.label,
  },
  link: {
    textDecorationLine: 'underline'
  },
  specialAccessButton: {
  alignItems: 'center',
  alignSelf: 'center',
  justifyContent: 'center',
  marginTop: 12,
  minHeight: 40,
  paddingHorizontal: 16,
},

specialAccessText: {
  color: colors.label,
  fontSize: 14,
  fontWeight: '600',
  textDecorationLine: 'underline',
},

specialAccessHeading: {
  color: colors.label,
  fontSize: 18,
  fontWeight: '700',
  marginBottom: 14,
  textAlign: 'center',
},

specialAccessInput: {
  backgroundColor: 'rgba(255,255,255,0.12)',
  borderColor: 'rgba(255,255,255,0.25)',
  borderRadius: 14,
  borderWidth: 1,
  color: colors.label,
  fontSize: 16,
  height: 54,
  marginBottom: 12,
  paddingHorizontal: 16,
},
});