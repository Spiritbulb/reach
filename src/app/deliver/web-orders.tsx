import { openOnWeb } from '@/lib/open-on-web';
import { ReachAPI, WebOrder } from '@/lib/reach';
import { useVendorProfile } from '@/lib/useVendorProfile';
import { webPathFromUrl } from '@/lib/web-path';
import { EmptyState, ErrorState, kes, ListSkeleton, Pill, radius, Refresh, space, Text, useColors } from '@/ui';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

// Orders on the store's own web storefront. Separate from Reach orders (which Reach pays out);
// these are paid to the merchant directly. Read-only here: tapping one opens the web settings, signed in.

function statusPill(o: WebOrder) {
  if (o.fulfillment_status === 'fulfilled') return <Pill tone="success" label="Fulfilled" />;
  if (o.status === 'paid') return <Pill tone="tint" label="Paid" />;
  if (o.status === 'pending') return <Pill tone="warning" label="Pending" />;
  return <Pill label={o.status} />;
}

export default function WebOrders() {
  const color = useColors();
  const { profile, error: profileError, retry } = useVendorProfile();
  const [orders, setOrders] = useState<WebOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [settingsPath, setSettingsPath] = useState<string | null>(null);
  const slug = profile?.storeSlug ?? null;

  useEffect(() => {
    ReachAPI.vendorStores()
      .then((list) => {
        const url = list.find((s) => s.current)?.settingsUrl;
        setSettingsPath(url ? webPathFromUrl(url) : null);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    ReachAPI.store
      .orders(slug)
      .then((list) => {
        if (!active) return;
        setOrders(list);
        setError(null);
      })
      .catch((e) => active && setError(e instanceof Error ? e.message : 'Could not load orders'))
      .finally(() => active && setRefreshing(false));
    return () => {
      active = false;
    };
  }, [slug, attempt]);

  if (profileError) return <ErrorState message={profileError} onRetry={retry} />;
  if (error && !orders) return <ErrorState message={error} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!orders) return <ListSkeleton rows={5} />;

  return (
    <FlatList
      style={{ backgroundColor: color.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}
      data={orders}
      keyExtractor={(o) => o.id}
      refreshControl={
        <Refresh
          refreshing={refreshing}
          tintColor={color.tint}
          onRefresh={() => {
            setRefreshing(true);
            setAttempt((n) => n + 1);
          }}
        />
      }
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      ListEmptyComponent={<EmptyState icon="globe-outline" title="No web orders yet" body="Orders on your own storefront show up here." />}
      renderItem={({ item }) => {
        const count = item.items.reduce((n, i) => n + i.quantity, 0);
        return (
          <Pressable
            accessibilityRole="button"
            disabled={!settingsPath}
            onPress={() => settingsPath && openOnWeb(`${settingsPath}/orders`)}
            style={({ pressed }) => ({ padding: space.lg, borderRadius: radius.lg, backgroundColor: pressed ? color.surfaceRaised : color.surface })}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text variant="headline">{item.order_number}</Text>
                <Text variant="footnote" tone="secondary" style={{ marginTop: 2 }}>
                  {count} item{count === 1 ? '' : 's'}
                  {item.created_at ? ` · ${new Date(item.created_at).toLocaleDateString()}` : ''}
                  {item.customer_phone ? ` · ${item.customer_phone}` : ''}
                </Text>
              </View>
              {statusPill(item)}
            </View>
            <Text variant="headline" style={{ marginTop: space.sm }}>
              {item.currency === 'KES' ? kes(item.total) : `${item.currency} ${item.total}`}
            </Text>
          </Pressable>
        );
      }}
    />
  );
}
