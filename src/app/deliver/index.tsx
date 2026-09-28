import { Header } from '@/components/header';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReachAPI } from '../../lib/reach';
import { colors, type as t } from '../_theme';

const SESSION_KEY = 'reach_courier_session';

export default function DeliverGate() {
  const router = useRouter();
  const [key, setKey] = useState('');
  const [error, setError] = useState(false);
  const [checking, setChecking] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reveal, setReveal] = useState(false);

  const headAnim = useRef(new Animated.Value(0)).current;
  const formAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    SecureStore.getItemAsync(SESSION_KEY).then((raw) => {
      if (raw) router.replace('/deliver/dashboard');
    });

    const run = (v: Animated.Value, delay: number) =>
      Animated.timing(v, {
        toValue: 1,
        duration: 500,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      });
    Animated.parallel([run(headAnim, 0), run(formAnim, 150)]).start();
  }, []);

  const rise = (v: Animated.Value) => ({
    opacity: v,
    transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
  });

  async function submit() {
    setChecking(true);
    setError(false);
    try {
      const session = await ReachAPI.verifyCourierKey(key.trim());
      if (!session) {
        setError(true);
        return;
      }
      await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
      await SecureStore.setItemAsync('reach_role', 'rch-vendor');
      router.replace('/deliver/dashboard');
    } finally {
      setChecking(false);
    }
  }

  const canSubmit = key.trim().length > 0 && !checking;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* soft gold glow, same as role picker */}
      <View style={styles.glowOuter} pointerEvents="none" />
      <View style={styles.glowInner} pointerEvents="none" />

      <Header hideBackLabel />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.center}>
          <Animated.View style={[styles.header, rise(headAnim)]}>
            <Text style={styles.title}>
              Get
              <Text style={styles.titleAccent}> access</Text>
            </Text>
            <Text style={styles.subtitle}>Enter the key given to you for your store.</Text>
          </Animated.View>

          <Animated.View style={rise(formAnim)}>
            <Text style={styles.sectionHeader}>STORE KEY</Text>
            <View
              style={[
                styles.inputCard,
                focused && styles.inputFocused,
                error && styles.inputError,
              ]}
            >
              <TextInput
                style={styles.input}
                placeholder="e.g. munch-hub-a1234"
                placeholderTextColor="#6b6a6a"
                secureTextEntry={!reveal}
                autoCapitalize="none"
                autoCorrect={false}
                value={key}
                onChangeText={(v) => {
                  setKey(v);
                  if (error) setError(false);
                }}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                onSubmitEditing={canSubmit ? submit : undefined}
                returnKeyType="go"
                selectionColor={colors.tint}
              />
              <Pressable onPress={() => setReveal((r) => !r)} hitSlop={10}>
                <Text style={styles.reveal}>{reveal ? 'Hide' : 'Show'}</Text>
              </Pressable>
            </View>

            {error && (
              <Text style={styles.fieldError}>
                That key isn't recognised, or has been revoked.
              </Text>
            )}

            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                !canSubmit && styles.primaryBtnDisabled,
                pressed && canSubmit && { opacity: 0.8, transform: [{ scale: 0.985 }] },
              ]}
              disabled={!canSubmit}
              onPress={submit}
            >
              {checking ? (
                <ActivityIndicator color={colors.bg} />
              ) : (
                <Text style={styles.primaryBtnText}>Enter</Text>
              )}
            </Pressable>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },

  glowOuter: {
    position: 'absolute',
    top: -140,
    right: -120,
    width: 380,
    height: 380,
    borderRadius: 190,
    backgroundColor: 'rgba(192,178,67,0.06)',
  },
  glowInner: {
    position: 'absolute',
    top: -60,
    right: -50,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(192,178,67,0.08)',
  },

  center: { flex: 1, justifyContent: 'center', paddingHorizontal: 20 },

  header: { marginBottom: 36 },
  accent: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.tint,
    marginBottom: 20,
  },
  title: { ...t.largeTitle, fontSize: 40, lineHeight: 46, letterSpacing: -0.5 },
  titleAccent: { color: colors.tint },
  subtitle: { ...t.body, color: '#a8a8ad', marginTop: 12 },

  sectionHeader: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8a8a8e',
    letterSpacing: 0.8,
    marginLeft: 4,
    marginBottom: 8,
  },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingRight: 14,
    marginBottom: 8,
  },
  inputFocused: { borderColor: 'rgba(192,178,67,0.6)' },
  inputError: { borderColor: colors.destructive },
  input: {
    flex: 1,
    fontSize: 17,
    color: colors.label,
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  reveal: { color: colors.tint, fontSize: 14, fontWeight: '600' },

  fieldError: {
    color: colors.destructive,
    fontSize: 13,
    marginTop: 4,
    marginLeft: 4,
    marginBottom: 4,
  },

  primaryBtn: {
    backgroundColor: colors.tint,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 20,
  },
  primaryBtnDisabled: { opacity: 0.4 },
  primaryBtnText: { fontSize: 17, fontWeight: '700', color: colors.bg },
});