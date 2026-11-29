import { useDataChanged } from '@/lib/offline/events';
import { maskKenyanPhone } from '@/lib/phone';
import { ReachAPI, VendorProfile, VendorStoreDetails } from '@/lib/reach';
import { useStoreRole } from '@/lib/useStoreRole';
import { ErrorState, ListSkeleton, Refresh, Row, Section, space, useColors } from '@/ui';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';

// Owners only (the tab is hidden for key-joined staff): the store's Reach listing, its storefront,
// and its team. Everything here opens a detail screen pushed over the tabs.

function listingLabel(p: { approvalStatus: VendorProfile['approvalStatus']; listed: boolean }): string {
  switch (p.approvalStatus) {
    case 'approved':
      return p.listed ? 'On Reach' : 'Hidden';
    case 'pending':
      return 'In review';
    case 'rejected':
      return 'Sent back';
    case 'suspended':
      return 'Paused';
    default:
      return 'Not listed';
  }
}

function areaCount(s: VendorStoreDetails): number {
  return (s.areaId ? 1 : 0) + s.extraAreaIds.filter((id) => id !== s.areaId).length;
}

export default function StoreTab() {
  const color = useColors();
  const router = useRouter();
  const { managed } = useStoreRole();
  const [profile, setProfile] = useState<VendorProfile | null>(null);
  const [store, setStore] = useState<VendorStoreDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [p, s] = await Promise.all([ReachAPI.getVendorProfile(), ReachAPI.getVendorStore().catch(() => null)]);
      if (!p) {
        setError('You no longer have access to this store.');
        return;
      }
      setProfile(p);
      setStore(s);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load your store');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useDataChanged(load);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  if (error && !profile) return <ErrorState message={error} onRetry={load} />;
  if (!profile) return <ListSkeleton rows={6} />;

  const areas = store ? areaCount(store) : null;
  const delivery = () => router.push('/deliver/delivery');

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}
        refreshControl={<Refresh refreshing={refreshing} onRefresh={onRefresh} tintColor={color.tint} />}
      >
        <Section title="Selling on Reach">
          <Row title="Listing" value={listingLabel(store ?? profile)} chevron onPress={delivery} />
          <Row title="Delivery areas" value={areas === null ? undefined : String(areas)} chevron onPress={delivery} />
          <Row title="M-Pesa for payouts" value={store ? (store.payoutPhone ? maskKenyanPhone(store.payoutPhone) : 'Not set') : undefined} chevron last onPress={delivery} />
        </Section>

        <Section title="Your storefront">
          <Row title="Web orders" subtitle="Orders on your storefront" chevron onPress={() => router.push('/deliver/web-orders')} />
          <Row title="Branding" subtitle="Name, logo and description" chevron last={!profile.storeUrl} onPress={() => router.push('/deliver/branding')} />
          {profile.storeUrl ? <Row title="Visit storefront" chevron last onPress={() => Linking.openURL(profile.storeUrl!).catch(() => {})} /> : null}
        </Section>

        <Section title="Team and numbers">
          <Row title="Staff keys" subtitle="Let your team run orders" chevron onPress={() => router.push('/deliver/keys')} />
          <Row title="Analytics" subtitle="Sales and visitors" chevron last={managed.length < 2} onPress={() => router.push('/deliver/analytics')} />
          {managed.length > 1 ? <Row title="Switch store" chevron last onPress={() => router.push('/sell/start')} /> : null}
        </Section>
      </ScrollView>
    </View>
  );
}
