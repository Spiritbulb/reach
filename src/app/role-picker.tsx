import { signOut } from '@/lib/auth';
import { fetchMe, Me, ROLE_ROUTE_KEYS } from '@/lib/role';
import { Banner, Button, color, haptic, Row, Section, space, Text } from '@/ui';
import { Image as ExpoImage } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const BACKGROUND = require('@/assets/images/hero-bg-2.jpg');

export default function RolePicker() {
  const router = useRouter();
  const { switch: switching } = useLocalSearchParams<{ switch?: string }>();
  const [me, setMe] = useState<Me | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const next = await fetchMe();
      // Someone with a role and no admin rights has nothing to choose: go straight in.
      if (next.role && !next.isAdmin && !switching) {
        await SecureStore.setItemAsync('reach_role', next.role);
        router.replace(ROLE_ROUTE_KEYS[next.role] as never);
        return;
      }
      setMe(next);
    } catch (e) {
      if (e instanceof Error && e.message === 'unauthenticated') {
        router.replace('/');
        return;
      }
      setFailed(true); // network or server hiccup: never show the picker on a guess
    }
  }, [router, switching]);

  useEffect(() => {
    load();
  }, [load]);

  async function go(role: string, path: string) {
    haptic.tap();
    await SecureStore.setItemAsync('reach_role', role);
    router.replace(path as never);
  }

  async function onSignOut() {
    await signOut();
    router.replace('/');
  }

  const body = !me ? (
    <View style={styles.center}>
      {failed ? (
        <>
          <Text variant="title2" style={{ textAlign: 'center' }}>Couldn’t load your account</Text>
          <Button title="Try again" onPress={load} variant="secondary" compact style={{ marginTop: space.lg }} />
          <Button title="Sign out" onPress={onSignOut} variant="plain" compact style={{ marginTop: space.sm }} />
        </>
      ) : (
        <ActivityIndicator size="large" color={color.tint} />
      )}
    </View>
  ) : (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text variant="largeTitle">{me.role ? 'Where to?' : 'You made it!'}</Text>
      <Text variant="body" tone="secondary" style={{ marginTop: space.xs, marginBottom: space.xl }}>
        {me.role ? 'Pick a view.' : 'Pick one. Your choice is tied to your account.'}
      </Text>

      {!me.role && (
        <Section footer="You can’t shop and sell from the same account. To do both, use two accounts.">
          <Row
            title="I’m shopping"
            subtitle="Browse what’s available near you and get it delivered"
            left={<Text variant="title2">🛍️</Text>}
            chevron
            onPress={() => router.replace('/onboarding/buyer')}
          />
          <Row
            title="I’m selling"
            subtitle="Enter your store’s key to manage orders and stock"
            left={<Text variant="title2">🏪</Text>}
            chevron
            last
            onPress={() => router.replace('/deliver')}
          />
        </Section>
      )}

      {me.role === 'rch-customer' && (
        <Section>
          <Row title="Shop" subtitle="Browse and order" left={<Text variant="title2">🛍️</Text>} chevron last onPress={() => go('rch-customer', '/buy')} />
        </Section>
      )}
      {me.role === 'rch-vendor' && (
        <Section>
          <Row title="My store" subtitle="Orders, products and payouts" left={<Text variant="title2">🏪</Text>} chevron last onPress={() => go('rch-vendor', '/deliver/dashboard')} />
        </Section>
      )}

      {me.isAdmin && (
        <>
          <Banner tone="tint" icon="shield-checkmark" title="You’re a Reach admin" body="Review stores, manage areas and see what Reach has earned." />
          <Section>
            <Row title="Reach admin" subtitle="Reviews, areas and money" left={<Text variant="title2">🛡️</Text>} chevron last onPress={() => go('admin', '/admin')} />
          </Section>
        </>
      )}

      <Button title="Sign out" onPress={onSignOut} variant="plain" />
    </ScrollView>
  );

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <ExpoImage source={BACKGROUND} contentFit="cover" style={[StyleSheet.absoluteFill, { opacity: 0.35 }]} />
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        {body}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl },
  scroll: { padding: space.lg, paddingTop: space.xxl },
});
