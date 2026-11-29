import { signOut } from '@/lib/auth';
import { orderStatusLabel } from '@/lib/order-status';
import { normalizeKenyanPhone } from '@/lib/phone';
import { ReachAPI, ShopOrder, ShopperProfile } from '@/lib/reach';
import { Banner, Button, EmptyState, ErrorState, Field, kes, ListSkeleton, Pill, Refresh, Row, Section, space, Text, useColors } from '@/ui';
import { ThemeSection } from '@/ui/ThemeSection';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, ScrollView } from 'react-native';

const SUPPORT_URL = 'https://wa.me/thatbush';

export default function ShopperAccount() {
  const color = useColors();
  const router = useRouter();
  const [me, setMe] = useState<ShopperProfile | null>(null);
  const [orders, setOrders] = useState<ShopOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [profile, list] = await Promise.all([ReachAPI.shopMe(), ReachAPI.getShopOrders()]);
      setMe(profile);
      setOrders(list);
      setName((cur) => cur || profile.name || '');
      setPhone((cur) => cur || profile.mpesaPhone || '');
      setError(null);
    } catch (e) {
      if (e instanceof Error && e.message === 'unauthenticated') {
        router.replace('/shop-auth/sign-in');
        return;
      }
      setError(e instanceof Error ? e.message : 'Could not load your account');
    }
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const phoneNorm = normalizeKenyanPhone(phone);
  const phoneError = phone.length > 3 && !phoneNorm ? 'Enter a valid M-Pesa number, like 0712 345 678.' : null;
  const dirty = !!me && (name.trim() !== (me.name ?? '') || (phoneNorm ?? '') !== (me.mpesaPhone ?? ''));
  const canSave = dirty && name.trim().length > 1 && (!phone || !!phoneNorm) && !saving;

  async function save() {
    if (!canSave) return;
    setSaving(true);
    try {
      setMe(await ReachAPI.updateShopMe({ name: name.trim(), ...(phoneNorm ? { mpesaPhone: phoneNorm } : {}) }));
    } catch (e) {
      Alert.alert('Couldn’t save', e instanceof Error ? e.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  }

  function confirmSignOut() {
    Alert.alert('Sign out?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await signOut();
          router.replace('/');
        },
      },
    ]);
  }

  if (error && !me) return <ErrorState message={error} onRetry={load} />;
  if (!me) return <ListSkeleton rows={6} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={{ padding: space.lg }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        refreshControl={
          <Refresh
            refreshing={refreshing}
            tintColor={color.tint}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
          />
        }
      >
        <Text variant="body" tone="secondary" style={{ marginBottom: space.lg }}>
          {me.email}
        </Text>
        {me.linked ? (
          <Banner tone="success" icon="checkmark-circle" title="Your old orders are here" body="We linked the account you used before with this email." />
        ) : null}

        <Section title="Your orders">
          {orders === null ? (
            <ListSkeleton rows={2} />
          ) : orders.length === 0 ? (
            <EmptyState icon="receipt-outline" title="No orders yet" body="What you buy on Reach shows up here." />
          ) : (
            orders.map((o, i) => {
              const s = orderStatusLabel(o);
              return (
                <Row
                  key={o.id}
                  title={`${o.orderNumber} · ${kes(o.total)}`}
                  subtitle={`${new Date(o.createdAt).toLocaleDateString()} · ${o.items.reduce((n, it) => n + it.quantity, 0)} items`}
                  right={<Pill label={s.label} tone={s.tone} />}
                  chevron
                  last={i === orders.length - 1}
                  onPress={() => router.push({ pathname: '/buy/orders/[number]', params: { number: o.orderNumber } })}
                />
              );
            })
          )}
        </Section>

        {/* Fields sit on the screen background (like Edit profile), not inside the padding-less grouped card. */}
        <Text variant="footnote" tone="secondary" style={{ marginLeft: space.lg + space.xs, marginBottom: space.sm, letterSpacing: 0.4 }}>
          YOUR DETAILS
        </Text>
        <Field label="Name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
        <Field
          label="M-Pesa number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          error={phoneError}
        />
        <Button title="Save" onPress={save} loading={saving} disabled={!canSave} />
        <Text variant="footnote" tone="secondary" style={{ marginHorizontal: space.lg + space.xs, marginTop: space.sm, marginBottom: space.xl }}>
          We use this number for M-Pesa payments.
        </Text>

        <ThemeSection />

        <Button title="Contact support" variant="secondary" onPress={() => Linking.openURL(SUPPORT_URL).catch(() => {})} />
        <Button title="Sign out" variant="plain" onPress={confirmSignOut} style={{ marginTop: space.md }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
