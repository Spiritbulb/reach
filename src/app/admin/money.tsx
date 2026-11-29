import { Finance, FinanceVendor, ReachAPI } from '@/lib/reach';
import { Banner, Button, EmptyState, ErrorState, Field, haptic, kes, ListSkeleton, Refresh, Row, Section, space, Text, useColors } from '@/ui';
import { FormSheet } from '@/ui/FormSheet';
import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, ScrollView } from 'react-native';

export default function AdminMoney() {
  const color = useColors();
  const [data, setData] = useState<Finance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [paying, setPaying] = useState<FinanceVendor | null>(null);
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await ReachAPI.adminFinance());
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load the numbers');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function markPaid() {
    if (!paying) return;
    setBusy(true);
    try {
      const paid = await ReachAPI.adminMarkPaid(paying.vendor_id, ref.trim());
      haptic.success();
      setPaying(null);
      setRef('');
      Alert.alert('Recorded', `${kes(paid)} marked as paid to ${paying.name}.`);
      await load();
    } catch (e: any) {
      haptic.error();
      Alert.alert('Couldn’t record that', e?.message ?? 'Try again.');
    } finally {
      setBusy(false);
    }
  }

  const all = data?.allTime;
  const owing = (all?.vendors ?? []).filter((v) => v.owed > 0);
  const others = (all?.vendors ?? []).filter((v) => v.owed === 0);

  return (
    <ScrollView
      style={{ backgroundColor: color.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}
      refreshControl={<Refresh refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={color.tint} />}
    >
      {error && !data ? <ErrorState message={error} onRetry={load} /> : null}
      {!data && !error ? <ListSkeleton rows={4} /> : null}

      {data && all && (
        <>
          <Section title="Reach has earned" footer="Markup and service fees on paid orders.">
            <Row title="This month" value={kes(data.thisMonth.reach_earned)} />
            <Row title="All time" value={kes(all.reach_earned)} last />
          </Section>

          <Section title="Stores’ money" footer="Held money is paid by shoppers and waits until the store marks the order delivered.">
            <Row title="To pay out now" subtitle="Delivered, not yet paid" value={kes(all.owed)} />
            <Row title="Held until delivered" value={kes(all.held)} />
            <Row title="Already paid out" value={kes(all.paid_out)} last />
          </Section>

          <Text variant="title2" style={{ marginBottom: space.md, marginLeft: space.xs }}>Pay stores</Text>
          {owing.length === 0 ? (
            <EmptyState icon="checkmark-done-outline" title="You’re all caught up" body="Stores appear here once they mark orders delivered." />
          ) : (
            <Section footer="Send the amount by M-Pesa, then tap the store and record the confirmation code.">
              {owing.map((v, i) => (
                <Row key={v.vendor_id} title={v.name} subtitle={v.payout_phone ? `Send to ${v.payout_phone}` : 'No payout number yet'} value={kes(v.owed)} chevron last={i === owing.length - 1} onPress={() => { setRef(''); setPaying(v); }} />
              ))}
            </Section>
          )}

          {others.length > 0 && (
            <Section title="Other stores">
              {others.map((v, i) => (
                <Row key={v.vendor_id} title={v.name} subtitle={`Held ${kes(v.held)} · Paid ${kes(v.paid_out)}`} last={i === others.length - 1} />
              ))}
            </Section>
          )}
        </>
      )}

      <FormSheet visible={!!paying} title="Record a payout" onClose={() => setPaying(null)}>
        {paying && (
          <>
            <Text variant="title1">{kes(paying.owed)}</Text>
            <Text variant="body" tone="secondary" style={{ marginTop: space.xs, marginBottom: space.lg }}>owed to {paying.name}</Text>

            {paying.payout_phone ? (
              <Section>
                <Row title="Send M-Pesa to" value={paying.payout_phone} last onPress={async () => { await Clipboard.setStringAsync(paying.payout_phone!); haptic.tap(); }} />
              </Section>
            ) : (
              <Banner tone="warning" icon="alert-circle" title="No payout number" body="This store hasn’t added an M-Pesa number on its dashboard yet. Ask them before sending." />
            )}
            {paying.payout_phone ? <Button title={`Call ${paying.payout_phone}`} variant="plain" compact icon="call" onPress={() => Linking.openURL(`tel:${paying.payout_phone}`).catch(() => {})} style={{ marginBottom: space.lg }} /> : null}

            <Field label="M-Pesa confirmation code" value={ref} onChangeText={(v) => setRef(v.toUpperCase())} autoCapitalize="characters" autoCorrect={false} placeholder="e.g. SJK7H2LMNP" hint="After you’ve sent the money. This is saved with the payout." />
            <Button title={`Mark ${kes(paying.owed)} as paid`} onPress={markPaid} loading={busy} disabled={ref.trim().length < 3} />
          </>
        )}
      </FormSheet>
    </ScrollView>
  );
}
