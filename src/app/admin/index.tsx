import { AdminVendor, Finance, ReachAPI } from '@/lib/reach';
import { useDataChanged } from '@/lib/offline/events';
import { usePushPrompt } from '@/lib/usePushPrompt';
import { AccountButton } from '@/ui/AccountButton';
import { Banner, ErrorState, kes, ListSkeleton, Refresh, Row, Section, space, Text, useColors } from '@/ui';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';

export default function AdminHome() {
  const color = useColors();
  const router = useRouter();
  const [vendors, setVendors] = useState<AdminVendor[] | null>(null);
  const [finance, setFinance] = useState<Finance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Admins get pushed when a store asks to be listed; this is the only screen that registers them.
  const push = usePushPrompt('hear when a store asks to be listed');
  const refreshPush = push.refresh;

  const load = useCallback(async () => {
    try {
      const [v, f] = await Promise.all([ReachAPI.adminVendors(), ReachAPI.adminFinance()]);
      setVendors(v);
      setFinance(f);
      setError(null);
      refreshPush();
    } catch (e: any) {
      setError(e?.message === 'Forbidden' ? 'This account isn’t a Reach admin.' : (e?.message ?? 'Could not load'));
    }
  }, [refreshPush]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  useDataChanged(load); // back online, or a new-request push

  const pending = (vendors ?? []).filter((v) => v.approvalStatus === 'pending').length;
  const live = (vendors ?? []).filter((v) => v.approvalStatus === 'approved' && v.listed).length;

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Stack.Screen options={{ headerRight: () => <AccountButton /> }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}
        refreshControl={<Refresh refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={color.tint} />}
      >
        {error ? <ErrorState message={error} onRetry={load} /> : null}
        {!error && (!vendors || !finance) ? <ListSkeleton rows={3} /> : null}

        {vendors && finance && (
          <>
            {push.off ? (
              <Banner tone="tint" icon="notifications" title="Hear about new requests" body="Turn on notifications so you know when a store asks to be listed." action={{ label: 'Turn on', onPress: push.enable }} />
            ) : null}
            {pending > 0 ? (
              <Banner tone="tint" icon="time" title={`${pending} store${pending === 1 ? '' : 's'} waiting for review`} action={{ label: 'Review now', onPress: () => router.push('/admin/stores') }} />
            ) : null}

            <Section title="This month">
              <Row title="Reach earned" subtitle="Markup and service fees" value={kes(finance.thisMonth.reach_earned)} />
              <Row title="Shoppers paid" value={kes(finance.thisMonth.gross)} />
              <Row title="Orders" value={String(finance.thisMonth.orders)} last />
            </Section>

            <Section title="To do">
              <Row title="Stores" subtitle={`${live} live · ${pending} pending`} chevron onPress={() => router.push('/admin/stores')} />
              <Row title="Money" subtitle={finance.allTime.owed > 0 ? `${kes(finance.allTime.owed)} to pay out now` : 'Nothing to pay out right now'} chevron onPress={() => router.push('/admin/money')} />
              <Row title="Areas" subtitle="Where Reach delivers" chevron last onPress={() => router.push('/admin/areas')} />
            </Section>
            <Text variant="footnote" tone="secondary" style={{ textAlign: 'center' }}>Pull down to refresh.</Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}
