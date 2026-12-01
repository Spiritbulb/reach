import { useArea } from '@/lib/area';
import { useCart } from '@/lib/CartContext';
import { useDataChanged } from '@/lib/offline/events';
import { productCache } from '@/lib/productCache';
import { Product, ReachAPI } from '@/lib/reach';
import { AccountButton } from '@/ui/AccountButton';
import { CartBar } from '@/ui/CartBar';
import { ProductImage } from '@/ui/ProductImage';
import { EmptyState, ErrorState, haptic, kes, ListSkeleton, radius, Refresh, space, Text, useColors } from '@/ui';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, SectionList, View } from 'react-native';

type VendorSection = { vendorId: string; title: string; storeSlug: string | null; data: Product[] };

function ProductRow({ product, onOpen, onAdd, qtyInCart }: { product: Product; onOpen: () => void; onAdd: () => void; qtyInCart: number }) {
  const color = useColors();
  const soldOut = !product.inStock;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${kes(product.buyerPrice)}${soldOut ? ', sold out' : ''}`}
      onPress={onOpen}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', padding: space.md, backgroundColor: pressed ? color.surfaceRaised : color.surface, opacity: soldOut ? 0.55 : 1 })}
    >
      <ProductImage uri={product.images[0]} name={product.name} size={64} />
      <View style={{ flex: 1, marginHorizontal: space.md }}>
        <Text variant="headline" numberOfLines={1}>{product.name}</Text>
        <Text variant="subhead" tone="secondary" style={{ marginTop: 2 }}>{soldOut ? 'Sold out' : kes(product.buyerPrice)}</Text>
        {product.stockLeft != null && product.stockLeft > 0 && product.stockLeft <= 5 ? (
          <Text variant="caption" tone="warning" style={{ marginTop: 2 }}>Only {product.stockLeft} left</Text>
        ) : null}
      </View>
      {!soldOut && (
        <Pressable
          onPress={onAdd}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`Add ${product.name} to cart`}
          style={({ pressed }) => ({ minWidth: 44, minHeight: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: qtyInCart ? color.tintFill : color.tintSoft, opacity: pressed ? 0.7 : 1 })}
        >
          {qtyInCart ? <Text variant="headline" style={{ color: color.onTint }}>{qtyInCart}</Text> : <Ionicons name="add" size={24} color={color.tint} />}
        </Pressable>
      )}
    </Pressable>
  );
}

export default function Browse() {
  const color = useColors();
  const router = useRouter();
  const { selected, label, loading: areaLoading, error: areaError, reload: reloadAreas } = useArea();
  const { cart, addToCart } = useCart();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!selected) return;
    try {
      const list = await ReachAPI.getProducts(selected.id);
      productCache.setMany(list);
      setProducts(list);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load stores');
    }
  }, [selected]);

  // Reload whenever the area changes; show the skeleton, not the old area's stores.
  useEffect(() => {
    setProducts(null);
    load();
  }, [load]);
  useDataChanged(load); // a background refresh brought newer products, or a push

  const qty = useMemo(() => new Map(cart.map((l) => [l.product.id, l.qty])), [cart]);

  const sections = useMemo<VendorSection[]>(() => {
    const byVendor = new Map<string, VendorSection>();
    for (const p of products ?? []) {
      const key = p.vendorId ?? 'none';
      const s = byVendor.get(key) ?? { vendorId: key, title: p.vendorName, storeSlug: p.storeSlug, data: [] };
      s.data.push(p);
      byVendor.set(key, s);
    }
    return [...byVendor.values()].sort((a, b) => a.title.localeCompare(b.title));
  }, [products]);

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  const header = (
    <Stack.Screen options={{ headerRight: () => <AccountButton /> }} />
  );

  // Not chosen yet: the whole screen is the one question that matters.
  if (!selected) {
    return (
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        {header}
        {areaError ? (
          <ErrorState message={areaError} onRetry={reloadAreas} />
        ) : areaLoading ? (
          <ListSkeleton rows={3} />
        ) : (
          <EmptyState icon="location-outline" title="Where are you shopping from?" body="Pick your area and we’ll show the stores that deliver to you." action={{ label: 'Choose area', onPress: () => router.push('/buy/area') }} />
        )}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      {header}
      <SectionList
        sections={sections}
        keyExtractor={(p) => p.id}
        contentInsetAdjustmentBehavior="automatic"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 120 }}
        refreshControl={<Refresh refreshing={refreshing} onRefresh={onRefresh} tintColor={color.tint} />}
        ListHeaderComponent={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Shopping from ${label}. Change area`}
            onPress={() => {
              router.push('/buy/area');
            }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', minHeight: 44, marginBottom: space.sm, opacity: pressed ? 0.6 : 1 })}
          >
            <Ionicons name="location" size={18} color={color.tint} />
            <Text variant="headline" style={{ marginLeft: space.xs }}>{label}</Text>
            <Ionicons name="chevron-down" size={16} color={color.secondary} style={{ marginLeft: space.xs }} />
          </Pressable>
        }
        renderSectionHeader={({ section }) => (
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: space.lg, marginBottom: space.sm, marginHorizontal: space.xs }}>
            <Text variant="title2">{section.title}</Text>
            {section.storeSlug ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push({ pathname: '/buy/store/[slug]', params: { slug: section.storeSlug! } })}
                hitSlop={10}
              >
                <Text variant="subhead" tone="tint">Visit store</Text>
              </Pressable>
            ) : null}
          </View>
        )}
        renderSectionFooter={() => null}
        renderItem={({ item, index, section }) => (
          <View
            style={{
              overflow: 'hidden',
              borderTopLeftRadius: index === 0 ? radius.lg : 0,
              borderTopRightRadius: index === 0 ? radius.lg : 0,
              borderBottomLeftRadius: index === section.data.length - 1 ? radius.lg : 0,
              borderBottomRightRadius: index === section.data.length - 1 ? radius.lg : 0,
              borderBottomWidth: index === section.data.length - 1 ? 0 : 0.5,
              borderBottomColor: color.separator,
            }}
          >
            <ProductRow
              product={item}
              qtyInCart={qty.get(item.id) ?? 0}
              onOpen={() => router.push({ pathname: '/buy/[id]', params: { id: item.id } })}
              onAdd={() => {
                haptic.tap();
                addToCart(item);
              }}
            />
          </View>
        )}
        ListEmptyComponent={
          products === null && !error ? (
            <ListSkeleton rows={4} />
          ) : error ? (
            <ErrorState message={error} onRetry={onRefresh} />
          ) : (
            <EmptyState
              icon="storefront-outline"
              title={`No stores in ${label} yet`}
              body="We’re adding stores all the time. Try a nearby area."
              action={{ label: 'Change area', onPress: () => router.push('/buy/area') }}
            />
          )
        }
      />
      <CartBar />
    </View>
  );
}
