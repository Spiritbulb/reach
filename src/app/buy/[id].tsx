import { useCart } from '@/lib/CartContext';
import { productCache } from '@/lib/productCache';
import { AccountButton } from '@/ui/AccountButton';
import { CartBar } from '@/ui/CartBar';
import { Button, EmptyState, haptic, kes, radius, space, Text, useColors } from '@/ui';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

export default function ProductPage() {
  const color = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { cart, addToCart, setCartLine } = useCart();
  const product = productCache.get(String(id));
  const [page, setPage] = useState(0);
  const [failed, setFailed] = useState<Record<number, boolean>>({});

  if (!product) {
    return (
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        <EmptyState icon="alert-circle-outline" title="Couldn’t find that item" action={{ label: 'Back to browse', onPress: () => router.replace('/buy') }} />
      </View>
    );
  }

  const inCart = cart.find((l) => l.product.id === product.id)?.qty ?? 0;
  const max = product.stockLeft ?? Infinity;
  const images = product.images ?? [];

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <Stack.Screen options={{ headerRight: () => <AccountButton /> }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} showsVerticalScrollIndicator={false}>
        <View style={{ width, aspectRatio: 1, backgroundColor: color.surface }}>
          {images.length ? (
            <FlatList
              data={images}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(u, i) => `${i}-${u}`}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
              renderItem={({ item, index }) =>
                failed[index] ? (
                  <View style={{ width, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <Text variant="largeTitle" tone="tertiary">{product.name.charAt(0).toUpperCase()}</Text>
                  </View>
                ) : (
                  <Image source={{ uri: item }} style={{ width, aspectRatio: 1 }} contentFit="cover" transition={150} onError={() => setFailed((f) => ({ ...f, [index]: true }))} accessibilityLabel={`${product.name}, photo ${index + 1}`} />
                )
              }
            />
          ) : (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="largeTitle" tone="tertiary">{product.name.charAt(0).toUpperCase()}</Text>
            </View>
          )}
          {images.length > 1 && (
            // Page dots sit on the photo, so they stay white in both themes.
            <View style={{ position: 'absolute', bottom: space.md, alignSelf: 'center', flexDirection: 'row', gap: 6 }}>
              {images.map((_, i) => (
                <View key={i} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: i === page ? '#ffffff' : 'rgba(255,255,255,0.35)' }} />
              ))}
            </View>
          )}
        </View>

        <View style={{ padding: space.lg }}>
          <Text variant="title1">{product.name}</Text>
          <Text variant="title2" tone="tint" style={{ marginTop: space.xs }}>{kes(product.buyerPrice)}</Text>

          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.md, flexWrap: 'wrap', gap: space.sm }}>
            <Text variant="subhead" tone="secondary">Sold by</Text>
            <Text variant="subhead">{product.vendorName}</Text>
            {product.storeSlug ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push({ pathname: '/buy/store/[slug]', params: { slug: product.storeSlug! } })}
                hitSlop={10}
              >
                <Text variant="subhead" tone="tint">Visit store</Text>
              </Pressable>
            ) : null}
          </View>

          {!product.inStock ? (
            <Text variant="callout" tone="danger" style={{ marginTop: space.md }}>Sold out</Text>
          ) : product.stockLeft != null && product.stockLeft <= 5 ? (
            <Text variant="callout" tone="warning" style={{ marginTop: space.md }}>Only {product.stockLeft} left</Text>
          ) : null}

          {product.description ? (
            <Text variant="body" tone="secondary" style={{ marginTop: space.lg }}>{product.description}</Text>
          ) : null}
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.lg, paddingBottom: space.xl, backgroundColor: color.bg, borderTopWidth: 0.5, borderTopColor: color.separator }}>
        {inCart === 0 ? (
          <Button
            title={product.inStock ? `Add to cart · ${kes(product.buyerPrice)}` : 'Sold out'}
            disabled={!product.inStock}
            onPress={() => {
              haptic.tap();
              addToCart(product);
            }}
          />
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: color.surface, borderRadius: radius.md }}>
              <Pressable accessibilityLabel="Remove one" hitSlop={6} onPress={() => { setCartLine(product.id, inCart - 1); }} style={{ width: 50, height: 50, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="remove" size={22} color={color.tint} />
              </Pressable>
              <Text variant="headline" style={{ minWidth: 28, textAlign: 'center' }}>{inCart}</Text>
              <Pressable accessibilityLabel="Add one" disabled={inCart >= max} hitSlop={6} onPress={() => { addToCart(product); }} style={{ width: 50, height: 50, alignItems: 'center', justifyContent: 'center', opacity: inCart >= max ? 0.35 : 1 }}>
                <Ionicons name="add" size={22} color={color.tint} />
              </Pressable>
            </View>
            <Button title="View cart" variant="secondary" onPress={() => router.push('/buy/cart')} style={{ flex: 1 }} />
          </View>
        )}
      </View>
    </View>
  );
}
