import { AdminVendor, ReachAPI } from '@/lib/reach';
import { EmptyState, ErrorState, ListSkeleton, Pill, Refresh, Row, Section, Segmented, space, useColors } from '@/ui';
import { approvalPill } from '@/ui/approval';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

type Filter = 'pending' | 'live' | 'other';

export default function AdminStores() {
  const color = useColors();
  const router = useRouter();
  const [vendors, setVendors] = useState<AdminVendor[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('pending');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setVendors(await ReachAPI.adminVendors());
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load stores');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const shown = useMemo(() => {
    const all = vendors ?? [];
    if (filter === 'pending') return all.filter((v) => v.approvalStatus === 'pending');
    if (filter === 'live') return all.filter((v) => v.approvalStatus === 'approved');
    return all.filter((v) => ['draft', 'rejected', 'suspended'].includes(v.approvalStatus));
  }, [vendors, filter]);

  return (
    <ScrollView
      style={{ backgroundColor: color.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}
      refreshControl={<Refresh refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={color.tint} />}
    >
      <Segmented value={filter} onChange={setFilter} options={[{ value: 'pending', label: 'Pending' }, { value: 'live', label: 'Live' }, { value: 'other', label: 'Other' }]} />
      <View style={{ height: space.lg }} />

      {error && !vendors ? <ErrorState message={error} onRetry={load} /> : null}
      {!vendors && !error ? <ListSkeleton rows={4} /> : null}
      {vendors && shown.length === 0 ? (
        <EmptyState icon="checkmark-done-outline" title={filter === 'pending' ? 'Nothing to review' : 'No stores here'} body={filter === 'pending' ? 'New listing requests will show up here.' : undefined} />
      ) : null}

      {shown.length > 0 && (
        <Section>
          {shown.map((v, i) => {
            const pill = approvalPill(v.approvalStatus, v.listed);
            return (
              <Row
                key={v.id}
                title={v.name}
                subtitle={[v.areaName ?? 'No area yet', v.legacy ? 'hand-made' : `${v.activeProducts ?? 0} products`].join(' · ')}
                right={<Pill tone={pill.tone} label={pill.label} />}
                chevron
                last={i === shown.length - 1}
                onPress={() => router.push({ pathname: '/admin/store/[id]', params: { id: v.id } })}
              />
            );
          })}
        </Section>
      )}
    </ScrollView>
  );
}
