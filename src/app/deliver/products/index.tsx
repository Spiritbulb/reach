import { ReachAPI, VendorProduct } from '@/lib/reach';
import { color, EmptyState, ErrorState, HIT, kes, ListSkeleton, Pill, radius, space, Text } from '@/ui';
import { ProductImage } from '@/ui/ProductImage';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';

export default function VendorProducts() {
  const router = useRouter();
  const [products, setProducts] = useState<VendorProduct[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Owners add products here; key-joined staff edit the ones the store has.
  const [owner, setOwner] = useState(false);

  useEffect(() => {
    ReachAPI.vendorStores()
      .then((list) => setOwner(list.some((s) => s.current)))
      .catch(() => {});
  }, []);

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
    <>
      <Stack.Screen
        options={{
          headerRight: owner
            ? () => (
                <Pressable accessibilityRole="button" accessibilityLabel="New product" hitSlop={8} onPress={() => router.push('/deliver/products/new')} style={{ minWidth: HIT, minHeight: HIT, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="add" size={28} color={color.tint} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <FlatList
        style={{ backgroundColor: color.bg }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}
        data={products}
        keyExtractor={(p) => p.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={color.tint} />}
        ListEmptyComponent={
          owner ? (
            <EmptyState icon="cube-outline" title="No products yet" body="Add your first product." action={{ label: 'New product', onPress: () => router.push('/deliver/products/new') }} />
          ) : (
            <EmptyState icon="cube-outline" title="No products yet" body="The store owner adds products. You can edit prices, stock and photos here." />
          )
        }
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
    </>
  );
}
