import { registerForPush } from '@/lib/push';
import { ManagedStore, ReachAPI, ReachOrder, VendorEarnings, VendorProfile } from '@/lib/reach';
import { AccountButton } from '@/ui/AccountButton';
import { Banner, Button, color, EmptyState, ErrorState, haptic, kes, ListSkeleton, Pill, radius, Row, Section, Segmented, space, Text } from '@/ui';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Linking, Platform, RefreshControl, ScrollView, View } from 'react-native';

const SESSION_KEY = 'reach_courier_session';
const DASHBOARD_URL = 'https://mcloud.co.ke/org';

function timeAgo(iso?: string) {
  if (!iso) return '';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return `${Math.round(hrs / 24)} d ago`;
}

function ListingBanner({ profile, onFix }: { profile: VendorProfile; onFix?: () => void }) {
  // Owners fix their listing in the app; key-joined staff are pointed at the web dashboard.
  const open = onFix ?? (() => Linking.openURL(DASHBOARD_URL).catch(() => {}));
  switch (profile.approvalStatus) {
    case 'approved':
      return profile.listed ? null : (
        <Banner tone="warning" icon="eye-off" title="Your store is hidden from shoppers" body="You switched it off. List it again from your store dashboard." action={{ label: 'Open dashboard', onPress: open }} />
      );
    case 'pending':
      return <Banner tone="tint" icon="time" title="Reach is reviewing your store" body="You can set up products and keys meanwhile. Shoppers will see you once you’re approved." />;
    case 'rejected':
      return <Banner tone="danger" icon="alert-circle" title="Reach sent your request back" body={profile.reviewNote ?? 'Check your store details and request again.'} action={{ label: 'Fix on dashboard', onPress: open }} />;
    case 'suspended':
      return <Banner tone="danger" icon="pause-circle" title="Reach has paused your store" body={profile.reviewNote ?? 'Contact Reach support to find out why.'} />;
    default:
      return <Banner tone="neutral" icon="storefront" title="You’re not on Reach yet" body="Choose where you deliver and ask to be listed from your store dashboard." action={{ label: 'Open dashboard', onPress: open }} />;
  }
}

export default function Dashboard() {
  const router = useRouter();
  const [profile, setProfile] = useState<VendorProfile | null>(null);
  const [earnings, setEarnings] = useState<VendorEarnings | null>(null);
  const [orders, setOrders] = useState<ReachOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<'todo' | 'done'>('todo');
  const [notifyOff, setNotifyOff] = useState(false);
  // Stores this account owns or administers. Empty for key-joined staff, who only run orders.
  const [managed, setManaged] = useState<ManagedStore[]>([]);
  const owner = managed.some((m) => m.current);

  const load = useCallback(async () => {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    if (!raw) {
      router.replace('/deliver');
      return;
    }
    try {
      // Ask the server who we are every time: a revoked store key means we are no longer a vendor.
      const p = await ReachAPI.getVendorProfile();
      if (!p) {
        await SecureStore.deleteItemAsync(SESSION_KEY);
        Alert.alert('Access ended', 'You no longer have access to this store. Ask the owner for a store key, or open one of your own stores.');
        router.replace('/deliver');
        return;
      }
      setProfile(p);
      const [o, e, m] = await Promise.all([
        ReachAPI.getOrdersForVendor(p.id),
        ReachAPI.getVendorEarnings().catch(() => null),
        ReachAPI.vendorStores().catch(() => [] as ManagedStore[]),
      ]);
      setOrders(o);
      setEarnings(e);
      setManaged(m);
      setError(null);

      // Keep this device's push token fresh; if notifications are off, offer to turn them on.
      const perm = await Notifications.getPermissionsAsync().catch(() => null);
      if (perm?.granted) registerForPush();
      else setNotifyOff(true);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load your store');
    }
  }, [router]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function confirmDeliver(order: ReachOrder) {
    Alert.alert('Mark as delivered?', `${order.order_number} will move to delivered and your payout will be released.`, [
      { text: 'Not yet', style: 'cancel' },
      {
        text: 'Yes, delivered',
        onPress: async () => {
          setBusyId(order.id);
          try {
            await ReachAPI.markDelivered(order.id);
            haptic.success();
            await load();
          } catch (e: any) {
            haptic.error();
            Alert.alert('Couldn’t update the order', e?.message ?? 'Try again.');
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  }

  async function enableNotifications() {
    const result = await registerForPush();
    if (result === 'ok') setNotifyOff(false);
    else if (result === 'error') Alert.alert('Couldn’t finish setting up', 'Notifications are allowed, but we couldn’t register this phone. Check your connection and try again.');
    else Alert.alert('Notifications are off', 'Turn them on for Reach in Settings to hear about new orders.', [{ text: 'Not now', style: 'cancel' }, { text: 'Open Settings', onPress: () => Linking.openSettings() }]);
  }

  const { todo, done } = useMemo(() => {
    const isDone = (o: ReachOrder) => o.fulfillment_status === 'fulfilled';
    return { todo: (orders ?? []).filter((o) => !isDone(o)), done: (orders ?? []).filter(isDone) };
  }, [orders]);
  const shown = tab === 'todo' ? todo : done;

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Stack.Screen options={{ title: profile?.name ?? 'My store', headerRight: () => <AccountButton /> }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={color.tint} />}
      >
        {error && !profile ? <ErrorState message={error} onRetry={load} /> : null}
        {!profile && !error ? <ListSkeleton rows={3} /> : null}

        {profile && (
          <>
            <ListingBanner profile={profile} onFix={owner ? () => router.push('/deliver/store') : undefined} />
            {notifyOff && <Banner tone="tint" icon="notifications" title="Hear about new orders" body="Turn on notifications so you know the moment someone orders." action={{ label: 'Turn on', onPress: enableNotifications }} />}

            {profile.approvalStatus === 'approved' && profile.listed && profile.areaName ? (
              <View style={{ marginBottom: space.lg }}>
                <Pill tone="success" label={`Live in ${profile.areaName}`} />
              </View>
            ) : null}

            {earnings && (
              <Section title="Payouts" footer={earnings.lastPayout ? `Last payout ${timeAgo(earnings.lastPayout.at)}${earnings.lastPayout.ref ? `, ref ${earnings.lastPayout.ref}` : ''}.` : 'Reach sends what you’re owed to your M-Pesa after you mark orders delivered.'}>
                <Row title="To receive" subtitle="Delivered, Reach is sending it" value={kes(earnings.owed)} />
                <Row title="Held until delivered" subtitle="Paid by shoppers, waiting on you" value={kes(earnings.held)} />
                <Row title="Paid out" value={kes(earnings.paidOut)} last />
              </Section>
            )}

            <Section>
              <Row title="Products" subtitle="Prices, stock and photos" chevron onPress={() => router.push('/deliver/products')} last={!profile.storeUrl} />
              {profile.storeUrl ? <Row title="Visit my storefront" chevron last onPress={() => Linking.openURL(profile.storeUrl!).catch(() => {})} /> : null}
            </Section>

            {owner && profile.storeSlug ? (
              <Section title="Manage store" footer="Web orders are from your own storefront, separate from Reach orders below.">
                <Row title="Web orders" subtitle="Orders on your storefront" chevron onPress={() => router.push('/deliver/web-orders')} />
                <Row title="Branding" subtitle="Name, logo and description" chevron onPress={() => router.push('/deliver/branding')} />
                <Row title="Delivery and payouts" subtitle="Areas you deliver to, M-Pesa number" chevron onPress={() => router.push('/deliver/store')} />
                <Row title="Staff keys" subtitle="Let your team run orders" chevron onPress={() => router.push('/deliver/keys')} />
                <Row title="Analytics" subtitle="Sales and visitors" chevron last={managed.length < 2} onPress={() => router.push('/deliver/analytics')} />
                {managed.length > 1 ? <Row title="Switch store" chevron last onPress={() => router.push('/sell/start')} /> : null}
              </Section>
            ) : null}

            <Segmented
              value={tab}
              onChange={setTab}
              options={[
                { value: 'todo', label: `To deliver${todo.length ? ` (${todo.length})` : ''}` },
                { value: 'done', label: `Delivered${done.length ? ` (${done.length})` : ''}` },
              ]}
            />
            <View style={{ height: space.lg }} />

            {orders === null ? (
              <ListSkeleton rows={2} />
            ) : shown.length === 0 ? (
              <EmptyState
                icon={tab === 'todo' ? 'bag-check-outline' : 'time-outline'}
                title={tab === 'todo' ? 'Nothing to deliver' : 'No delivered orders yet'}
                body={tab === 'todo' ? 'New orders show up here and we’ll notify you. Pull down to refresh.' : undefined}
              />
            ) : (
              shown.map((o) => {
                const count = o.items.reduce((n, i) => n + i.quantity, 0);
                const where = [o.deliver_to?.address, o.deliver_to?.area].filter(Boolean).join(', ');
                return (
                  <View key={o.id} style={{ backgroundColor: color.surface, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md, opacity: tab === 'done' ? 0.8 : 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <View style={{ flex: 1 }}>
                        <Text variant="headline">{o.order_number}</Text>
                        <Text variant="footnote" tone="secondary" style={{ marginTop: 2 }}>{count} item{count === 1 ? '' : 's'} · {timeAgo(o.created_at)}</Text>
                      </View>
                      <Pill tone={tab === 'todo' ? 'warning' : 'success'} label={tab === 'todo' ? 'Deliver' : 'Delivered'} />
                    </View>

                    <View style={{ marginTop: space.md }}>
                      {o.items.map((i, idx) => (
                        <Text key={idx} variant="body" style={{ marginBottom: 2 }}>
                          <Text variant="body" tone="tint">{i.quantity}× </Text>
                          {i.title}
                        </Text>
                      ))}
                    </View>

                    {tab === 'todo' && where ? (
                      <View style={{ marginTop: space.md, paddingTop: space.md, borderTopWidth: 0.5, borderTopColor: color.separator }}>
                        <Text variant="footnote" tone="secondary">DELIVER TO</Text>
                        <Text variant="body" style={{ marginTop: 2 }}>{where}</Text>
                        <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.md }}>
                          {o.deliver_to?.phone ? <Button compact variant="secondary" icon="call" title="Call" style={{ flex: 1 }} onPress={() => Linking.openURL(`tel:${o.deliver_to!.phone}`).catch(() => {})} /> : null}
                          <Button
                            compact
                            variant="secondary"
                            icon="navigate"
                            title="Directions"
                            style={{ flex: 1 }}
                            onPress={() => {
                              const q = encodeURIComponent(where);
                              Linking.openURL(Platform.OS === 'ios' ? `http://maps.apple.com/?q=${q}` : `geo:0,0?q=${q}`).catch(() => {});
                            }}
                          />
                        </View>
                      </View>
                    ) : null}

                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: space.md }}>
                      <Text variant="subhead" tone="secondary">You receive</Text>
                      <Text variant="headline">{kes(o.total)}</Text>
                    </View>

                    {tab === 'todo' ? <Button title="Mark delivered" onPress={() => confirmDeliver(o)} loading={busyId === o.id} style={{ marginTop: space.md }} /> : null}
                  </View>
                );
              })
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
