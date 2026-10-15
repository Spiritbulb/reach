import { ReachAPI, VendorProduct } from '@/lib/reach';
import { color, EmptyState, ErrorState, kes, ListSkeleton, Pill, radius, space, Text } from '@/ui';
import { ProductImage } from '@/ui/ProductImage';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';

export default function VendorProducts() {
  const router = useRouter();
  const [products, setProducts] = useState<VendorProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setProducts(await ReachAPI.getProductsForVendor());
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load products');
    }
  }, []);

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

  if (error && !products) return <ErrorState message={error} onRetry={load} />;
  if (!products) return <ListSkeleton rows={6} />;

  return (
    <FlatList
      style={{ backgroundColor: color.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}
      data={products}
      keyExtractor={(p) => p.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={color.tint} />}
      ListEmptyComponent={<EmptyState icon="cube-outline" title="No products yet" body="Add products from your store dashboard on the web, then edit prices, stock and photos here." />}
      ItemSeparatorComponent={() => <View style={{ height: space.sm }} />}
      renderItem={({ item }) => {
        const low = item.trackInventory && item.inventoryQuantity <= 3;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, ${kes(item.price)}`}
            onPress={() => router.push({ pathname: '/deliver/products/[id]', params: { id: item.id } })}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', padding: space.md, borderRadius: radius.lg, backgroundColor: pressed ? color.surfaceRaised : color.surface })}
          >
            <ProductImage uri={item.images[0]} name={item.name} size={60} />
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text variant="headline" numberOfLines={1}>{item.name}</Text>
              <Text variant="subhead" tone="secondary" style={{ marginTop: 2 }}>
                {kes(item.price)} · {item.trackInventory ? `${item.inventoryQuantity} in stock` : 'Stock not tracked'}
              </Text>
              <View style={{ flexDirection: 'row', gap: space.xs, marginTop: space.xs }}>
                {!item.isActive ? <Pill label="Hidden" /> : null}
                {low ? <Pill tone={item.inventoryQuantity === 0 ? 'danger' : 'warning'} label={item.inventoryQuantity === 0 ? 'Out of stock' : 'Low stock'} /> : null}
              </View>
            </View>
          </Pressable>
        );
      }}
    />
  );
}
