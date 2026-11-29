import { useCart } from '@/lib/CartContext';
import { productCache } from '@/lib/productCache';
import { Product, ReachAPI, ShopStore } from '@/lib/reach';
import { CartBar } from '@/ui/CartBar';
import { ProductImage } from '@/ui/ProductImage';
import { EmptyState, ErrorState, haptic, kes, ListSkeleton, radius, space, Text, useColors, useTheme } from '@/ui';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';

// A store's own page inside Reach, like its web storefront: banner, logo, what it is about, where
// it delivers, then its products with search and categories. Buying here is the normal Reach cart.

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

function Chip({ label, active, accent, onPress }: { label: string; active: boolean; accent: string; onPress: () => void }) {
  const color = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 36,
        paddingHorizontal: space.md,
        borderRadius: radius.pill,
        justifyContent: 'center',
        backgroundColor: active ? accent : color.surface,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {/* White on the store's own accent colour: the accent is merchant-chosen, not themed. */}
      <Text variant="subhead" style={{ color: active ? '#fff' : color.label }}>
        {label}
      </Text>
    </Pressable>
  );
}

function ProductCard({ product, width, accent, qtyInCart, onOpen, onAdd }: {
  product: Product;
  width: number;
  accent: string;
  qtyInCart: number;
  onOpen: () => void;
  onAdd: () => void;
}) {
  const soldOut = !product.inStock;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${kes(product.buyerPrice)}${soldOut ? ', sold out' : ''}`}
      onPress={onOpen}
      style={({ pressed }) => ({ width, opacity: soldOut ? 0.55 : pressed ? 0.8 : 1 })}
    >
      <View>
        <ProductImage uri={product.images[0]} name={product.name} style={{ borderRadius: radius.lg }} />
        {!soldOut && (
          <Pressable
            onPress={onAdd}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Add ${product.name} to cart`}
            style={({ pressed }) => ({
              position: 'absolute',
              right: space.sm,
              bottom: space.sm,
              minWidth: 40,
              height: 40,
              paddingHorizontal: qtyInCart ? space.sm : 0,
              borderRadius: radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: accent,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            {/* White on the store's own accent colour (merchant-chosen, not themed). */}
            {qtyInCart ? <Text variant="headline" style={{ color: '#fff' }}>{qtyInCart}</Text> : <Ionicons name="add" size={22} color="#fff" />}
          </Pressable>
        )}
      </View>
      <Text variant="subhead" numberOfLines={2} style={{ marginTop: space.sm }}>
        {product.name}
      </Text>
      <Text variant="footnote" tone="secondary" style={{ marginTop: 2 }}>
        {soldOut ? 'Sold out' : kes(product.buyerPrice)}
      </Text>
    </Pressable>
  );
}

export default function StorePage() {
  const color = useColors();
  const { scheme } = useTheme();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { cart, addToCart } = useCart();
  const [store, setStore] = useState<ShopStore | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const q = useDebounced(query, 300);

  const accent = store?.accent && HEX.test(store.accent) ? store.accent : color.tint;
  const cardWidth = (width - space.lg * 2 - space.md) / 2;
  const qty = useMemo(() => new Map(cart.map((l) => [l.product.id, l.qty])), [cart]);

  const [attempt, setAttempt] = useState(0);
  // Products are kept with the filter they were loaded for, so a new search shows the skeleton
  // instead of the previous results.
  const filterKey = `${q}|${category ?? ''}|${attempt}`;
  const [loaded, setLoaded] = useState<{ key: string; list: Product[] } | null>(null);
  const products = loaded?.key === filterKey ? loaded.list : null;

  useEffect(() => {
    let active = true;
    ReachAPI.getShopStore(slug)
      .then((s) => {
        if (!active) return;
        setStore(s);
        setError(null);
      })
      .catch((e) => active && setError(e instanceof Error ? e.message : 'Could not load this store'));
    return () => {
      active = false;
    };
  }, [slug, attempt]);

  useEffect(() => {
    let active = true;
    ReachAPI.getShopStoreProducts(slug, { q, category })
      .then((list) => {
        if (!active) return;
        productCache.setMany(list);
        setLoaded({ key: filterKey, list });
      })
      .catch((e) => active && setError(e instanceof Error ? e.message : 'Could not load products'));
    return () => {
      active = false;
    };
  }, [slug, q, category, filterKey]);

  if (error && !store) return <ErrorState message={error} onRetry={() => setAttempt((n) => n + 1)} />;

  const header = store ? (
    <View>
      {store.bannerUrl ? (
        <Image source={{ uri: store.bannerUrl }} style={{ width, height: width * 0.45, marginHorizontal: -space.lg }} contentFit="cover" />
      ) : (
        <View style={{ width, height: 72, marginHorizontal: -space.lg, backgroundColor: accent, opacity: 0.25 }} />
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: -28 }}>
        <View style={{ borderRadius: radius.lg, borderWidth: 3, borderColor: color.bg, backgroundColor: color.surface, overflow: 'hidden' }}>
          <ProductImage uri={store.logoUrl} name={store.name} size={64} />
        </View>
      </View>
      <Text variant="title1" style={{ marginTop: space.sm }}>
        {store.name}
      </Text>
      {store.description ? (
        <Text variant="body" tone="secondary" style={{ marginTop: space.xs }}>
          {store.description}
        </Text>
      ) : null}
      {store.areas.length ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.sm }}>
          <Ionicons name="bicycle-outline" size={16} color={color.secondary} />
          <Text variant="footnote" tone="secondary" style={{ marginLeft: space.xs, flex: 1 }} numberOfLines={2}>
            Delivers to {store.areas.join(', ')}
          </Text>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.lg, backgroundColor: color.surface, borderRadius: radius.md, paddingHorizontal: space.md }}>
        <Ionicons name="search" size={18} color={color.secondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={`Search ${store.name}`}
          placeholderTextColor={color.tertiary}
          selectionColor={accent}
          keyboardAppearance={scheme}
          returnKeyType="search"
          autoCorrect={false}
          accessibilityLabel={`Search ${store.name}`}
          style={{ flex: 1, minHeight: 44, marginLeft: space.sm, color: color.label, fontSize: 17 }}
        />
        {query ? (
          <Pressable accessibilityLabel="Clear search" hitSlop={10} onPress={() => setQuery('')}>
            <Ionicons name="close-circle" size={18} color={color.secondary} />
          </Pressable>
        ) : null}
      </View>

      {store.categories.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingVertical: space.md }} style={{ marginHorizontal: -space.lg }}>
          <View style={{ width: space.lg - space.sm }} />
          <Chip label="All" active={!category} accent={accent} onPress={() => { setCategory(null); }} />
          {store.categories.map((c) => (
            <Chip
              key={c.slug}
              label={c.name}
              active={category === c.slug}
              accent={accent}
              onPress={() => {
                setCategory(category === c.slug ? null : c.slug);
              }}
            />
          ))}
          <View style={{ width: space.lg - space.sm }} />
        </ScrollView>
      ) : (
        <View style={{ height: space.md }} />
      )}
    </View>
  ) : (
    <ListSkeleton rows={3} />
  );

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Stack.Screen options={{ title: store?.name ?? '', headerTintColor: accent }} />
      <FlatList
        data={products ?? []}
        keyExtractor={(p) => p.id}
        numColumns={2}
        columnWrapperStyle={{ gap: space.md, marginBottom: space.lg }}
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 120 }}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <ProductCard
            product={item}
            width={cardWidth}
            accent={accent}
            qtyInCart={qty.get(item.id) ?? 0}
            onOpen={() => router.push({ pathname: '/buy/[id]', params: { id: item.id } })}
            onAdd={() => {
              haptic.tap();
              addToCart(item);
            }}
          />
        )}
        ListEmptyComponent={
          !store ? null : products === null ? (
            <ListSkeleton rows={3} />
          ) : (
            <EmptyState
              icon="search-outline"
              title={q || category ? 'Nothing matches' : 'No products yet'}
              body={q || category ? 'Try another search or category.' : 'This store hasn’t added anything yet.'}
            />
          )
        }
      />
      <CartBar />
    </View>
  );
}
