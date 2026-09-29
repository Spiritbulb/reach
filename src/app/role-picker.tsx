import { fetchRole, routeForRole } from '@/lib/role';
import { Image as ExpoImage } from 'expo-image';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, type } from './_theme';

// swap this per variation later
const BACKGROUND: ImageSourcePropType = require('@/assets/images/hero-bg-2.jpg');

export default function RolePicker() {
  const router = useRouter();
  const [status, setStatus] = useState<'checking' | 'ready' | 'error'>('checking');

  const headAnim = useRef(new Animated.Value(0)).current;
  const buyAnim = useRef(new Animated.Value(0)).current;
  const deliverAnim = useRef(new Animated.Value(0)).current;

  const check = useCallback(async () => {
    setStatus('checking');
    try {
      const role = await fetchRole();
      if (role) {
        router.replace(routeForRole(role) as any);
        return;
      }
      setStatus('ready'); // no role yet, show the picker
    } catch (e) {
      if (e instanceof Error && e.message === 'unauthenticated') {
        router.replace('/'); // landing route
        return;
      }
      setStatus('error'); // network or server hiccup, never show the picker
    }
  }, [router]);

  useEffect(() => {
    check();
  }, [check]);

  // only animate once we know the picker is actually needed
  useEffect(() => {
    if (status !== 'ready') return;
    const run = (v: Animated.Value, delay: number) =>
      Animated.timing(v, {
        toValue: 1,
        duration: 500,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });
    Animated.parallel([run(headAnim, 0), run(buyAnim, 150), run(deliverAnim, 300)]).start();
  }, [status]);

  const rise = (v: Animated.Value) => ({
    opacity: v,
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
  });

  if (status !== 'ready') {
    return (
      <View style={styles.screen}>
        <ExpoImage source={BACKGROUND} contentFit="cover" style={StyleSheet.absoluteFill} />
        <SafeAreaView style={[styles.content, { alignItems: 'center' }]}>
          {status === 'checking' ? (
            <ActivityIndicator size="large" color={colors.tint} />
          ) : (
            <>
              <Text style={styles.subtitle}>Couldn't load your account.</Text>
              <Pressable onPress={check} style={{ marginTop: 16 }}>
                <Text style={{ color: colors.tint, fontWeight: '700', fontSize: 17 }}>Try again</Text>
              </Pressable>
            </>
          )}
        </SafeAreaView>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ExpoImage source={BACKGROUND} contentFit="cover" style={StyleSheet.absoluteFill} />

      <SafeAreaView style={styles.content} edges={['top', 'bottom']}>
        <Animated.View style={[styles.header, rise(headAnim)]}>
          <Text style={styles.title}>
            You
            <Text style={styles.titleAccent}> made it!</Text>
          </Text>
          <Text style={styles.subtitle}>Pick one. Your choice is tied to your account</Text>
        </Animated.View>

        <View style={styles.choices}>
          <Animated.View style={rise(buyAnim)}>
            <Pressable
              style={({ pressed }) => [styles.roleCard, pressed && styles.rolePressed]}
              onPress={() => router.replace('/onboarding/buyer')}
            >
              <View style={[styles.roleIcon, { backgroundColor: colors.muted }]}>
                <Text style={styles.roleIconText}>🛍️</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.roleTitle}>I'm shopping</Text>
                <Text style={styles.roleSub}>
                  Browse what's available right now and get it delivered
                </Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          </Animated.View>

          <Animated.View style={rise(deliverAnim)}>
            <Pressable
              style={({ pressed }) => [
                styles.roleCard,
                styles.roleCardAccent,
                pressed && styles.rolePressed,
              ]}
              onPress={() => router.replace('/deliver')}
            >
              <View style={[styles.roleIcon, { backgroundColor: colors.tint }]}>
                <Text style={styles.roleIconText}>🚴</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.roleTitle}>I'm selling</Text>
                <Text style={styles.roleSub}>
                  Get listed on the marketplace. Enter your store's key to manage it
                </Text>
              </View>
              <Text style={[styles.chevron, { color: colors.tint }]}>›</Text>
            </Pressable>
          </Animated.View>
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

  // stacked layers fake a vertical gradient (no expo-linear-gradient)
 // three flex bands = smoother steps, no overlap, no gap
scrimWrap: {
  ...StyleSheet.absoluteFill,
},

  content: {
    flex: 1,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },

  header: { marginBottom: 40 },
  accent: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.tint,
    marginBottom: 20,
  },
  title: {
    ...type.largeTitle,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -0.5,
  },
  titleAccent: { color: colors.tint },
  subtitle: {
    ...type.body,
    color: '#a8a8ad',
    marginTop: 12,
  },

  choices: { gap: 14 },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    // slightly translucent so the photo hints through
    backgroundColor: 'rgba(42,42,42,0.88)',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  roleCardAccent: {
    borderColor: 'rgba(192,178,67,0.4)',
  },
  rolePressed: { opacity: 0.85, transform: [{ scale: 0.985 }] },
  roleIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  roleIconText: { fontSize: 24 },
  roleTitle: { fontSize: 18, fontWeight: '700', color: colors.label, marginBottom: 4 },
  roleSub: { fontSize: 13, color: '#a8a8ad', lineHeight: 18 },
  chevron: { fontSize: 26, color: '#8a8a8e', marginLeft: 8 },
});