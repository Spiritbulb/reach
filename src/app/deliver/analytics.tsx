import { AnalyticsTotals, ReachAPI } from '@/lib/reach';
import { useVendorProfile } from '@/lib/useVendorProfile';
import { ErrorState, kes, ListSkeleton, Row, Section, Segmented, space, useColors } from '@/ui';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

// The store's own numbers (web storefront), the same totals the merchant app shows.
type Days = '7' | '30' | '90';

function change(now?: number, before?: number): string | undefined {
  if (now == null || before == null || before === 0) return undefined;
  const pct = Math.round(((now - before) / before) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}% vs previous period`;
}

export default function Analytics() {
  const color = useColors();
  const { profile, error: profileError, retry } = useVendorProfile();
  const [days, setDays] = useState<Days>('30');
  const [data, setData] = useState<{ days: Days; totals: AnalyticsTotals } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const slug = profile?.storeSlug ?? null;

  useEffect(() => {
    if (!slug) return;
    let active = true;
    ReachAPI.store
      .analytics(slug, Number(days))
      .then((totals) => {
        if (!active) return;
        setData({ days, totals });
        setError(null);
      })
      .catch((e) => active && setError(e instanceof Error ? e.message : 'Could not load analytics'));
    return () => {
      active = false;
    };
  }, [slug, days]);

  if (profileError) return <ErrorState message={profileError} onRetry={retry} />;
  if (error && !data) return <ErrorState message={error} onRetry={retry} />;

  const t = data?.days === days ? data.totals.totals ?? {} : null;
  const p = data?.totals.previous ?? {};
  return (
    <ScrollView style={{ backgroundColor: color.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}>
      <Segmented
        value={days}
        onChange={setDays}
        options={[
          { value: '7', label: '7 days' },
          { value: '30', label: '30 days' },
          { value: '90', label: '90 days' },
        ]}
      />
      <View style={{ height: space.lg }} />
      {!t ? (
        <ListSkeleton rows={4} />
      ) : (
        <Section footer="From your own storefront. Reach orders and payouts are on your store screen.">
          <Row title="Sales" value={kes(t.revenue ?? 0)} subtitle={change(t.revenue, p.revenue)} />
          <Row title="Orders" value={String(t.orders ?? 0)} subtitle={change(t.orders, p.orders)} />
          <Row title="Visitors" value={String(t.visitors ?? 0)} subtitle={change(t.visitors, p.visitors)} />
          <Row title="Page views" value={String(t.views ?? 0)} subtitle={change(t.views, p.views)} last />
        </Section>
      )}
    </ScrollView>
  );
}
