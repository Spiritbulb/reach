import { Header } from '@/components/header';
import { getValidAccessToken } from '@/lib/auth';
import { normalizeKenyanPhone } from '@/lib/phone';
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
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, type as t } from '../../_theme';

const MCLOUD_ORIGIN = 'https://mcloud.co.ke';
const MPESA_RE = /^0[71]\d{8}$/;

export default function BuyerOnboarding() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [focus, setFocus] = useState<'name' | 'phone' | null>(null);

  const phoneRef = useRef<TextInput>(null);
  const headAnim = useRef(new Animated.Value(0)).current;
  const formAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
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

  const phoneNorm = normalizeKenyanPhone(phone);
  const canSubmit = name.trim().length > 1 && !!phoneNorm && !saving;

  async function submit() {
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
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name: name.trim(), mpesaPhone: phoneNorm }),
      });

      if (res.status === 409) {
        setError(
          'This Google account is already registered as a vendor. Use a different account to shop.',
        );
        return;
      }
      if (!res.ok) {
        setError('Something went wrong. Try again.');
        return;
      }

      await SecureStore.setItemAsync('reach_role', 'rch-customer');
      router.replace('/buy');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.glowOuter} pointerEvents="none" />
      <View style={styles.glowInner} pointerEvents="none" />

      <Header hideBackLabel />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={[styles.header, rise(headAnim)]}>
            <Text style={styles.title}>
              almost
              <Text style={styles.titleAccent}> there</Text>
            </Text>
            <Text style={styles.subtitle}>
              We need a couple details so payments and delivery go smoothly.
            </Text>
          </Animated.View>

          <Animated.View style={rise(formAnim)}>
            <Text style={styles.sectionHeader}>YOUR NAME</Text>
            <View style={[styles.inputCard, focus === 'name' && styles.inputFocused]}>
              <TextInput
                style={styles.input}
                placeholder="e.g. Wangari Maathai"
                placeholderTextColor="#6b6a6a"
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
                returnKeyType="next"
                onSubmitEditing={() => phoneRef.current?.focus()}
                onFocus={() => setFocus('name')}
                onBlur={() => setFocus(null)}
                selectionColor={colors.tint}
              />
            </View>

            <Text style={styles.sectionHeader}>M-PESA NUMBER</Text>
            <View style={[styles.inputCard, focus === 'phone' && styles.inputFocused]}>
              <TextInput
                ref={phoneRef}
                style={styles.input}
                placeholder="07XX XXX XXX"
                placeholderTextColor="#6b6a6a"
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
                maxLength={13}
                returnKeyType="done"
                onSubmitEditing={canSubmit ? submit : undefined}
                onFocus={() => setFocus('phone')}
                onBlur={() => setFocus(null)}
                selectionColor={colors.tint}
              />
            </View>

            {error && <Text style={styles.fieldError}>{error}</Text>}

            <Pressable
              style={({ pressed }) => [
                styles.primaryBtn,
                !canSubmit && styles.primaryBtnDisabled,
                pressed && canSubmit && { opacity: 0.8, transform: [{ scale: 0.985 }] },
              ]}
              disabled={!canSubmit}
              onPress={submit}
            >
              {saving ? (
                <ActivityIndicator color={colors.bg} />
              ) : (
                <Text style={styles.primaryBtnText}>Continue</Text>
              )}
            </Pressable>
          </Animated.View>
        </ScrollView>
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

  // flexGrow + center keeps it vertically centred when there's room, scrollable when there isn't
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 24 },

  header: { marginBottom: 32 },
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
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    marginBottom: 18,
  },
  inputFocused: { borderColor: 'rgba(192,178,67,0.6)' },
  input: {
    fontSize: 17,
    color: colors.label,
    paddingHorizontal: 16,
    paddingVertical: 15,
  },

  fieldError: {
    color: colors.destructive,
    fontSize: 13,
    marginTop: -6,
    marginBottom: 8,
    marginLeft: 4,
    lineHeight: 18,
  },

  primaryBtn: {
    backgroundColor: colors.tint,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryBtnDisabled: { opacity: 0.4 },
  primaryBtnText: { fontSize: 17, fontWeight: '700', color: colors.bg },
});