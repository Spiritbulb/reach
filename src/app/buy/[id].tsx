import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
    Animated,
    Dimensions,
    Easing,
    FlatList,
    Image,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../components/header';
import { useCart } from '../../lib/CartContext';
import { productCache } from '../../lib/productCache';
import { colors, type as t } from '../_theme';

const { width: W } = Dimensions.get('window');

export default function ProductPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { count, addToCart } = useCart();
  const product = productCache.get(String(id));

  const [qty, setQty] = useState(1);
  const [page, setPage] = useState(0);
  const [added, setAdded] = useState(false);
  const [failed, setFailed] = useState<Record<number, boolean>>({});

  const enter = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 450,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, []);

  if (!product) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <Header onCartPress={() => router.push('/buy/cart')} cartCount={count} showMenu />
        <View style={styles.missing}>
          <Ionicons name="alert-circle-outline" size={40} color="#6b6a6a" />
          <Text style={styles.missingTitle}>Couldn't find that item</Text>
          <Pressable onPress={() => router.replace('/buy')}>
            <Text style={styles.link}>Back to browse</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const images = product.images?.length ? product.images : [];
  const total = product.buyerPrice * qty;
  const description = product.description;
  const maxQty = product.stockLeft == null ? 20 : Math.min(20, product.stockLeft);

  function handleAdd() {
    for (let i = 0; i < qty; i++) addToCart(product!);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <Header onCartPress={() => router.push('/buy/cart')} cartCount={count} showMenu />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 130 }}>
        {/* image gallery */}
        <View style={styles.galleryWrap}>
          {images.length > 0 ? (
            <FlatList
              data={images}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              keyExtractor={(u, i) => `${i}-${u}`}
              onMomentumScrollEnd={(e) =>
                setPage(Math.round(e.nativeEvent.contentOffset.x / (W - 32)))
              }
              renderItem={({ item, index }) =>
                failed[index] ? (
                  <View style={[styles.slide, styles.placeholder]}>
                    <Text style={styles.placeholderText}>{product.name.charAt(0).toUpperCase()}</Text>
                  </View>
                ) : (
                  <Image
                    source={{ uri: item }}
                    style={styles.slide}
                    resizeMode="cover"
                    onError={() => setFailed((f) => ({ ...f, [index]: true }))}
                  />
                )
              }
            />
          ) : (
            <View style={[styles.slide, styles.placeholder]}>
              <Text style={styles.placeholderText}>{product.name.charAt(0).toUpperCase()}</Text>
            </View>
          )}

          {images.length > 1 && (
            <View style={styles.dots}>
              {images.map((_, i) => (
                <View key={i} style={[styles.dot, i === page && styles.dotActive]} />
              ))}
            </View>
          )}
        </View>

        <Animated.View
          style={[
            styles.body,
            {
              opacity: enter,
              transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
            },
          ]}
        >
          <View style={styles.vendorRow}>
            <Ionicons name="storefront-outline" size={14} color="#8a8a8e" />
            <Text style={styles.vendor}>{product.vendorName}</Text>
          </View>

          {product.inStock && product.stockLeft != null && product.stockLeft <= 5 && (
  <Text style={styles.lowStock}>Only {product.stockLeft} left</Text>
)}
{!product.inStock && <Text style={styles.soldOut}>Sold out</Text>}

          <Text style={styles.name}>{product.name}</Text>
          <Text style={styles.price}>KES {product.buyerPrice.toLocaleString()}</Text>

          {!!description && (
            <>
              <Text style={styles.sectionHeader}>ABOUT</Text>
              <Text style={styles.description}>{description}</Text>
            </>
          )}

          <Text style={styles.sectionHeader}>DELIVERY</Text>
          <View style={styles.infoCard}>
            <Ionicons name="bicycle-outline" size={20} color={colors.tint} />
            <Text style={styles.infoText}>
              Delivered to you by a courier. You'll pay with M-Pesa at checkout.
            </Text>
          </View>
        </Animated.View>
      </ScrollView>

      {/* sticky action bar */}
      <View style={styles.actionWrap} pointerEvents="box-none">
        <View style={styles.actionBar}>
          <View style={styles.stepper}>
            <Pressable
              hitSlop={8}
              onPress={() => setQty((q) => Math.max(1, q - 1))}
              disabled={qty <= 1}
              style={qty <= 1 && { opacity: 0.35 }}
            >
              <Ionicons name="remove" size={20} color={colors.label} />
            </Pressable>
            <Text style={styles.qty}>{qty}</Text>
            <Pressable hitSlop={8} onPress={() => setQty((q) => Math.min(maxQty, q + 1))} disabled={qty >= maxQty}
  style={qty >= maxQty && { opacity: 0.35 }}>
  <Ionicons name="add" size={20} color={colors.label} />
</Pressable>
          </View>

          <Pressable
  style={({ pressed }) => [
    styles.addBtn,
    added && styles.addBtnDone,
    !product.inStock && styles.addBtnOff,
    pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] },
  ]}
  onPress={handleAdd}
  disabled={added || !product.inStock}
>
  <Ionicons name={added ? 'checkmark' : 'bag-add-outline'} size={20} color={colors.bg} />
  <Text style={styles.addBtnText}>
    {!product.inStock ? 'Sold out' : added ? 'Added' : `Add · KES ${total.toLocaleString()}`}
  </Text>
</Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },

  galleryWrap: { paddingHorizontal: 16, marginBottom: 20 },
  slide: { width: W - 32, height: W - 32, borderRadius: 20, backgroundColor: colors.card },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#2a2a2a' },
  placeholderText: { fontSize: 64, fontWeight: '700', color: '#525256' },
  dots: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 6,
    backgroundColor: 'rgba(10,10,10,0.5)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotActive: { backgroundColor: colors.tint, width: 16 },

  body: { paddingHorizontal: 20 },
  vendorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  vendor: { fontSize: 13, fontWeight: '500', color: '#8a8a8e' },
  name: { ...t.largeTitle, fontSize: 28, lineHeight: 34, letterSpacing: -0.4 },
  price: { fontSize: 22, fontWeight: '700', color: colors.tint, marginTop: 8 },

  sectionHeader: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8a8a8e',
    letterSpacing: 0.8,
    marginTop: 28,
    marginBottom: 10,
    marginLeft: 2,
  },
  description: { fontSize: 16, lineHeight: 24, color: '#a8a8ad' },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 14,
  },
  infoText: { flex: 1, fontSize: 14, lineHeight: 20, color: '#a8a8ad' },

  actionWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingBottom: 16 },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#242424',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 10,
    elevation: 8,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 12,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  qty: { fontSize: 17, fontWeight: '700', color: colors.label, minWidth: 18, textAlign: 'center' },
  addBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.tint,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  addBtnDone: { backgroundColor: '#34C759' },
  addBtnText: { fontSize: 16, fontWeight: '700', color: colors.bg },
  lowStock: { fontSize: 13, fontWeight: '600', color: '#FF9F0A', marginTop: 6 },
soldOut: { fontSize: 13, fontWeight: '600', color: colors.destructive, marginTop: 6 },
addBtnOff: { backgroundColor: '#3a3a3a' },

  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  missingTitle: { fontSize: 17, fontWeight: '600', color: colors.label },
  link: { fontSize: 15, fontWeight: '700', color: colors.tint },
});