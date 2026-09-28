import { productCache } from '@/lib/productCache';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../components/header';
import { useCart } from '../../lib/CartContext';
import { Product, ReachAPI } from '../../lib/reach';
import { colors, type as t } from '../_theme';

const SCREEN_PADDING = 16;
const GRID_GUTTER = 14;
const CARD_WIDTH = (Dimensions.get('window').width - SCREEN_PADDING * 2 - GRID_GUTTER) / 2;

function ProductCard({ product, onAdd, onOpen, index }: { product: Product; onAdd: () => void; onOpen: () => void; index: number }) {
  const [imageFailed, setImageFailed] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;
  const enter = useRef(new Animated.Value(0)).current;
  const firstImage = product.images?.[0];
  const hasImage = !!firstImage && !imageFailed;

  // staggered fade-in, capped so long lists don't wait forever
  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 400,
      delay: Math.min(index, 8) * 60,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, []);

  function handleAdd() {
    onAdd();
    setJustAdded(true);
    Animated.sequence([
      Animated.spring(scale, { toValue: 1.25, useNativeDriver: true, speed: 40, bounciness: 12 }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 40, bounciness: 8 }),
    ]).start();
    setTimeout(() => setJustAdded(false), 900);
  }

  return (
    <Animated.View
      style={[
        styles.cardWrap,
        {
          opacity: enter,
          transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
        },
      ]}
    >
      <Pressable onPress={onOpen} style={({ pressed }) => pressed && { opacity: 0.85 }}>
      <View style={styles.thumb}>
        {hasImage ? (
          <Image
            source={{ uri: firstImage }}
            style={styles.thumbImage}
            resizeMode="cover"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View style={styles.thumbPlaceholder}>
            <Text style={styles.thumbPlaceholderText}>{product.name.charAt(0).toUpperCase()}</Text>
          </View>
        )}
        <Pressable onPress={handleAdd} hitSlop={8} disabled={justAdded} style={styles.addFabPos}>
          <Animated.View
            style={[styles.addFab, justAdded && styles.addFabConfirmed, { transform: [{ scale }] }]}
          >
            <Ionicons name={justAdded ? 'checkmark' : 'add'} size={20} color={colors.bg} />
          </Animated.View>
        </Pressable>
      </View>
      <Text style={styles.vendorName} numberOfLines={1}>
        {product.vendorName}
      </Text>
      <Text style={styles.productName} numberOfLines={1}>
        {product.name}
      </Text>
      <Text style={styles.productPrice}>KES {product.buyerPrice.toLocaleString()}</Text>
      </Pressable>
    </Animated.View>
  );
}

export default function Browse() {
  const router = useRouter();
  const { count, addToCart } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toastText, setToastText] = useState<string | null>(null);
  const toastOpacity = useRef(new Animated.Value(0)).current;

  const load = useCallback(async () => {
    try {
      const list = await ReachAPI.getProducts();
productCache.setMany(list);
setProducts(list);
      setError(null);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      setLoading(true);
      load().finally(() => !cancelled && setLoading(false));
      return () => {
        cancelled = true;
      };
    }, [load])
  );

  async function onRefresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function handleAdd(item: Product) {
    addToCart(item);
    setToastText(`Added ${item.name}`);
    toastOpacity.stopAnimation();
    Animated.sequence([
      Animated.timing(toastOpacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.delay(1400),
      Animated.timing(toastOpacity, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (finished) setToastText(null);
    });
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <Header onCartPress={() => router.push('/buy/cart')} cartCount={count} showMenu />

      {toastText && (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.toastWrap,
            {
              opacity: toastOpacity,
              transform: [
                { translateY: toastOpacity.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) },
              ],
            },
          ]}
        >
          <View style={styles.toast}>
            <Ionicons name="checkmark-circle" size={16} color={colors.tint} />
            <Text style={styles.toastText}>{toastText}</Text>
          </View>
        </Animated.View>
      )}

      {loading && (
        <View style={{ paddingTop: 60 }}>
          <ActivityIndicator color={colors.tint} />
        </View>
      )}

      {error && !loading && (
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Couldn't load listings</Text>
          <Text style={styles.errorBody}>{error}</Text>
          <Pressable onPress={onRefresh}>
            <Text style={styles.errorRetry}>Try Again</Text>
          </Pressable>
        </View>
      )}

      {!loading && !error && (
        <FlatList
          data={products}
          keyExtractor={(p) => p.id}
          numColumns={2}
          columnWrapperStyle={{ justifyContent: 'space-between' }}
          contentContainerStyle={{ padding: SCREEN_PADDING, paddingBottom: 120 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.tint} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="storefront-outline" size={40} color="#6b6a6a" />
              <Text style={styles.emptyTitle}>Nothing listed yet</Text>
              <Text style={styles.emptyBody}>Check back soon, or pull down to refresh.</Text>
            </View>
          }
          renderItem={({ item, index }) => (
            <ProductCard product={item} index={index} onAdd={() => handleAdd(item)} onOpen={() => router.push({ pathname: '/buy/[id]', params: { id: item.id } })}/>
          )}
        />
      )}

      {count > 0 && (
        <View style={styles.cartBarWrap} pointerEvents="box-none">
          <Pressable
            style={({ pressed }) => [styles.cartBar, pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] }]}
            onPress={() => router.push('/buy/cart')}
          >
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{count}</Text>
            </View>
            <Text style={styles.cartBarText}>
              {count} item{count > 1 ? 's' : ''} in cart
            </Text>
            <Text style={styles.cartBarChevron}>View</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.tint} />
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },

  titleBlock: { marginBottom: 24, marginTop: 4 },
  accent: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.tint,
    marginBottom: 16,
  },
  title: { ...t.largeTitle, fontSize: 34, lineHeight: 40, letterSpacing: -0.5 },
  titleAccent: { color: colors.tint },

  cardWrap: { width: CARD_WIDTH, marginBottom: 22 },

  thumb: {
    width: CARD_WIDTH,
    height: CARD_WIDTH,
    borderRadius: 16,
    backgroundColor: colors.card,
    overflow: 'hidden',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  thumbImage: { width: '100%', height: '100%' },
  thumbPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2a2a2a',
  },
  thumbPlaceholderText: { fontSize: 36, fontWeight: '700', color: '#525256' },

  addFabPos: { position: 'absolute', right: 8, bottom: 8 },
  addFab: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.action,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
  addFabConfirmed: { backgroundColor: '#34C759' },

  vendorName: { fontSize: 12, fontWeight: '500', color: '#8a8a8e', marginBottom: 2 },
  productName: { fontSize: 15, fontWeight: '600', color: colors.label },
  productPrice: { fontSize: 14, fontWeight: '600', color: colors.tint, marginTop: 3 },

  toastWrap: {
    position: 'absolute',
    top: 90,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#242424',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    borderRadius: 20,
    paddingVertical: 9,
    paddingHorizontal: 16,
    elevation: 6,
  },
  toastText: { color: colors.label, fontSize: 13, fontWeight: '600' },

  emptyState: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 32, gap: 8 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: colors.label, marginTop: 4 },
  emptyBody: { fontSize: 15, color: '#8a8a8e', textAlign: 'center' },

  errorCard: {
    margin: 16,
    padding: 18,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  errorTitle: { fontSize: 17, fontWeight: '600', color: colors.label, marginBottom: 4 },
  errorBody: { fontSize: 15, color: '#8a8a8e', marginBottom: 12 },
  errorRetry: { fontSize: 15, fontWeight: '700', color: colors.tint },

  cartBarWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  cartBar: {
    backgroundColor: '#242424',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(192,178,67,0.35)',
    elevation: 8,
  },
  cartBadge: {
    backgroundColor: colors.tint,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  cartBadgeText: { color: colors.bg, fontSize: 12, fontWeight: '800' },
  cartBarText: { color: colors.label, fontSize: 15, fontWeight: '500', flex: 1 },
  cartBarChevron: { color: colors.tint, fontSize: 15, fontWeight: '700', marginRight: 2 },
});