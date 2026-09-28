import { signInWithGoogle } from '@/lib/auth';
import { Image as ExpoImage } from 'expo-image';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, type } from './_theme';


export default function Landing() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <View style={styles.screen}>
      <ExpoImage
        source={require('@/assets/images/hero-bg.jpg')}
        contentFit="cover"
        style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
      />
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
          <Pressable
            style={({ pressed }) => [styles.googleBtn, (pressed || loading) && { opacity: 0.7 }]}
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
          {error ? <Text style={styles.fieldError}>{error}</Text> : null}
          <Text style={styles.legal}>
            By continuing, you agree to our <Link href={'https://spiritb.uk/terms'} style={styles.link}>Terms</Link> & <Link href={'https://spiritb.uk/privacy'} style={styles.link}>Privacy Policy.</Link>
          </Text>
        </View>
      </SafeAreaView>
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
    bottom: 40,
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
  }
});