import { useAreaList } from '@/lib/useAreaList';
import { AdminVendor, ReachAPI } from '@/lib/reach';
import { Banner, Button, color, ErrorState, Field, haptic, ListSkeleton, Pill, Row, Section, space, Text } from '@/ui';
import { approvalPill } from '@/ui/approval';
import { FormSheet } from '@/ui/FormSheet';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, View } from 'react-native';

type Sheet = null | 'reject' | 'suspend' | 'area';

export default function AdminStore() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { areas } = useAreaList();
  const [vendor, setVendor] = useState<AdminVendor | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try {
      const list = await ReachAPI.adminVendors();
      const v = list.find((x) => x.id === id) ?? null;
      setVendor(v);
      setError(v ? null : 'That store no longer exists.');
    } catch (e: any) {
      setError(e?.message ?? 'Could not load this store');
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function decide(decision: 'approve' | 'reject' | 'suspend' | 'reinstate', extra?: { note?: string; areaId?: string }) {
    if (!vendor) return;
    setBusy(true);
    try {
      await ReachAPI.adminDecide(vendor.id, decision, extra);
      haptic.success();
      setSheet(null);
      setNote('');
      await load();
    } catch (e: any) {
      haptic.error();
      Alert.alert('Couldn’t do that', e?.message ?? 'Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!vendor) return <ListSkeleton rows={4} />;

  const pill = approvalPill(vendor.approvalStatus, vendor.listed);
  const canApprove = vendor.approvalStatus === 'pending' || vendor.approvalStatus === 'rejected';
  const towns = areas.filter((a) => !a.parent_id);

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Stack.Screen options={{ title: vendor.name }} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.lg }}>
          <Text variant="title1" style={{ flex: 1, marginRight: space.md }}>{vendor.name}</Text>
          <Pill tone={pill.tone} label={pill.label} />
        </View>

        {vendor.reviewNote && (vendor.approvalStatus === 'rejected' || vendor.approvalStatus === 'suspended') ? (
          <Banner tone="danger" icon="chatbox-ellipses" title="Your note to the store" body={vendor.reviewNote} />
        ) : null}
        {vendor.legacy ? <Banner tone="neutral" icon="information-circle" title="Hand-made vendor" body="This store has no storefront behind it yet, so it sells in every area until you place it." /> : null}
        {!vendor.areaId && vendor.approvalStatus === 'pending' ? <Banner tone="warning" icon="location" title="No delivery area" body="Place the store in an area before approving it." /> : null}

        <Section title="Store">
          <Row title="Delivers from" value={vendor.areaName ?? 'Not set'} chevron onPress={() => setSheet('area')} />
          <Row title="Active products" value={vendor.activeProducts == null ? '–' : String(vendor.activeProducts)} />
          <Row title="Store keys in use" value={String(vendor.activeKeys)} />
          <Row title="Payout number" value={vendor.payoutPhone ?? 'Not set'} last onPress={vendor.payoutPhone ? () => Linking.openURL(`tel:${vendor.payoutPhone}`).catch(() => {}) : undefined} />
        </Section>

        <Section title="Dates">
          <Row title="Requested" value={vendor.requestedAt ? new Date(vendor.requestedAt).toLocaleDateString('en-KE') : '–'} />
          <Row title="Reviewed" value={vendor.reviewedAt ? new Date(vendor.reviewedAt).toLocaleDateString('en-KE') : '–'} last />
        </Section>

        <View style={{ gap: space.md }}>
          {canApprove ? (
            <Button
              title="Approve"
              loading={busy}
              disabled={!vendor.areaId}
              onPress={() => decide('approve')}
            />
          ) : null}
          {vendor.approvalStatus === 'pending' ? <Button title="Send back with a note" variant="secondary" onPress={() => setSheet('reject')} /> : null}
          {vendor.approvalStatus === 'approved' ? <Button title="Pause store" variant="destructive" onPress={() => setSheet('suspend')} /> : null}
          {vendor.approvalStatus === 'suspended' ? <Button title="Reinstate" loading={busy} onPress={() => decide('reinstate')} /> : null}
        </View>
      </ScrollView>

      <FormSheet visible={sheet === 'reject' || sheet === 'suspend'} title={sheet === 'suspend' ? 'Pause this store' : 'Send back'} onClose={() => setSheet(null)}>
        <Text variant="body" tone="secondary" style={{ marginBottom: space.lg }}>
          {sheet === 'suspend' ? 'Shoppers stop seeing this store immediately. Tell the owner why.' : 'The owner sees this note and can fix it and ask again.'}
        </Text>
        <Field label="Note to the store" value={note} onChangeText={setNote} multiline numberOfLines={4} textAlignVertical="top" style={{ minHeight: 100, paddingTop: space.md }} maxLength={300} />
        <Button
          title={sheet === 'suspend' ? 'Pause store' : 'Send back'}
          variant={sheet === 'suspend' ? 'destructive' : 'primary'}
          loading={busy}
          disabled={note.trim().length < 3}
          onPress={() => decide(sheet === 'suspend' ? 'suspend' : 'reject', { note: note.trim() })}
        />
      </FormSheet>

      <FormSheet visible={sheet === 'area'} title="Delivers from" onClose={() => setSheet(null)}>
        {towns.map((town) => {
          const children = areas.filter((a) => a.parent_id === town.id);
          return (
            <Section key={town.id} title={town.name}>
              {[town, ...children].map((a, i, arr) => (
                <Row
                  key={a.id}
                  title={a.id === town.id ? `All of ${town.name}` : a.name}
                  selected={vendor.areaId === a.id}
                  last={i === arr.length - 1}
                  onPress={async () => {
                    if (!vendor) return;
                    setBusy(true);
                    try {
                      await ReachAPI.adminSetVendorArea(vendor.id, a.id);
                      haptic.success();
                      setSheet(null);
                      await load();
                    } catch (e: any) {
                      Alert.alert('Couldn’t set the area', e?.message ?? 'Try again.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              ))}
            </Section>
          );
        })}
      </FormSheet>
    </View>
  );
}
