import { ReachAPI, ReachOrder, VendorEarnings, VendorProfile } from '@/lib/reach';
import { openOnWeb } from '@/lib/open-on-web';
import { useDataChanged } from '@/lib/offline/events';
import { setToDeliverCount } from '@/lib/toDeliverCount';
import { usePushPrompt } from '@/lib/usePushPrompt';
import { useStoreRole } from '@/lib/useStoreRole';
import { Banner, Button, EmptyState, ErrorState, haptic, kes, ListSkeleton, Pill, radius, Refresh, Row, Section, Segmented, space, Text, useColors } from '@/ui';
import { useFocusEffect, useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Linking, Platform, ScrollView, View } from 'react-native';

const SESSION_KEY = 'reach_courier_session';
const DASHBOARD_PATH = '/org';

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
  const open = onFix ?? (() => openOnWeb(DASHBOARD_PATH));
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

export default function Orders() {
  const color = useColors();
  const router = useRouter();
  const [profile, setProfile] = useState<VendorProfile | null>(null);
  const [earnings, setEarnings] = useState<VendorEarnings | null>(null);
  const [orders, setOrders] = useState<ReachOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [tab, setTab] = useState<'todo' | 'done'>('todo');
  const push = usePushPrompt('hear about new orders');
  const refreshPush = push.refresh;
  // Stores this account owns or administers. Empty for key-joined staff, who only run orders.
  const { owner, reload: reloadRole } = useStoreRole();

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
      const [o, e] = await Promise.all([ReachAPI.getOrdersForVendor(p.id), ReachAPI.getVendorEarnings().catch(() => null), reloadRole()]);
      setOrders(o);
      setEarnings(e);
      setError(null);

      // Keep this device's push token fresh; if notifications are off, offer to turn them on.
      refreshPush();
    } catch (e: any) {
      setError(e?.message ?? 'Could not load your store');
    }
  }, [router, refreshPush, reloadRole]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useDataChanged(load); // back online, deliveries synced, or a new-order push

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
            const result = await ReachAPI.markDelivered(order.id);
            haptic.success();
            await load();
            if (result === 'queued') {
              Alert.alert('Saved on this phone', `You’re offline. ${order.order_number} will be marked delivered as soon as you’re back online.`);
            }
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

  const { todo, done } = useMemo(() => {
    const isDone = (o: ReachOrder) => o.fulfillment_status === 'fulfilled';
    return { todo: (orders ?? []).filter((o) => !isDone(o)), done: (orders ?? []).filter(isDone) };
  }, [orders]);
  const shown = tab === 'todo' ? todo : done;
  // The Orders tab badge.
  useEffect(() => {
    setToDeliverCount(todo.length);
  }, [todo.length]);

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Tabs.Screen options={{ headerTitle: profile?.name ?? 'My store' }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}
        refreshControl={<Refresh refreshing={refreshing} onRefresh={onRefresh} tintColor={color.tint} />}
      >
        {error && !profile ? <ErrorState message={error} onRetry={load} /> : null}
        {!profile && !error ? <ListSkeleton rows={3} /> : null}

        {profile && (
          <>
            <ListingBanner profile={profile} onFix={owner ? () => router.push('/deliver/delivery') : undefined} />
            {push.off && <Banner tone="tint" icon="notifications" title="Hear about new orders" body="Turn on notifications so you know the moment someone orders." action={{ label: 'Turn on', onPress: push.enable }} />}

            {profile.approvalStatus === 'approved' && profile.listed && profile.areaName ? (
              <View style={{ marginBottom: space.lg }}>
                <Pill tone="success" label={`Live in ${profile.areaName}`} />
              </View>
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
                      <Pill tone={tab === 'todo' ? 'warning' : o.pendingSync ? 'neutral' : 'success'} label={tab === 'todo' ? 'Deliver' : o.pendingSync ? 'Waiting to sync' : 'Delivered'} />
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

            {earnings && (
              <Section style={{ marginTop: space.md }} title="Payouts" footer={earnings.lastPayout ? `Last payout ${timeAgo(earnings.lastPayout.at)}${earnings.lastPayout.ref ? `, ref ${earnings.lastPayout.ref}` : ''}.` : 'Reach sends what you’re owed to your M-Pesa after you mark orders delivered.'}>
                <Row title="To receive" subtitle="Delivered, Reach is sending it" value={kes(earnings.owed)} />
                <Row title="Held until delivered" subtitle="Paid by shoppers, waiting on you" value={kes(earnings.held)} />
                <Row title="Paid out" value={kes(earnings.paidOut)} last />
              </Section>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
