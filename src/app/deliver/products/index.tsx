import { useFocusEffect, useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CourierSession, ReachAPI, VendorProduct } from '../../../lib/reach';
import { colors, type as t } from '../../_theme';

const SESSION_KEY = 'reach_courier_session';

export default function VendorProducts() {
  const router = useRouter();
  const [products, setProducts] = useState<VendorProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    if (!raw) {
      router.replace('/deliver');
      return;
    }
    const s: CourierSession = JSON.parse(raw);
    setProducts(await ReachAPI.getProductsForVendor(s.vendorId));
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

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.push('/deliver/dashboard')} hitSlop={8}>
          <Text style={styles.back}>‹ Back</Text>
        </Pressable>
        <Text style={styles.brand}>Products</Text>
        <View style={{ width: 44 }} />
      </View>

      {loading && <ActivityIndicator style={{ marginTop: 40 }} color={colors.tint} />}

      {!loading && (
        <FlatList
          contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
          data={products}
          keyExtractor={(p) => p.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.tint} />}
          ListEmptyComponent={<Text style={styles.empty}>No products linked to your store yet.</Text>}
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
              onPress={() => router.push({
  pathname: "/deliver/products/[id]",
  params: {
    id: item.id,
  },
})}
            >
              <View style={styles.thumb}>
                {item.images[0] ? (
                  <Image source={{ uri: item.images[0] }} style={styles.thumbImage} resizeMode="cover" />
                ) : (
                  <View style={styles.thumbPlaceholder}>
                    <Text style={styles.thumbPlaceholderText}>{item.name.charAt(0).toUpperCase()}</Text>
                  </View>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.productName} numberOfLines={1}>{item.name}</Text>
                <Text style={styles.productPrice}>KES {item.price.toLocaleString()}</Text>
<Text style={styles.stock}>
  {item.trackInventory ? `${item.inventoryQuantity} in stock` : 'Stock not tracked'}
</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16 },
  back: { color: colors.label, fontSize: 15 },
  brand: { ...t.display, fontSize: 17, color: colors.label },
  empty: { textAlign: 'center', color: colors.secondaryLabel, marginTop: 40 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: 12, padding: 12, marginBottom: 12 },
  thumb: { width: 52, height: 52, borderRadius: 10, overflow: 'hidden', marginRight: 12, backgroundColor: colors.tertiaryLabel },
  thumbImage: { width: '100%', height: '100%' },
  thumbPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  thumbPlaceholderText: { fontSize: 18, fontWeight: '600', color: colors.secondaryLabel },
  productName: { fontSize: 15, fontWeight: '600', color: colors.label },
  productPrice: { fontSize: 13, color: colors.secondaryLabel, marginTop: 2 },
  stock: { fontSize: 12, color: colors.secondaryLabel, marginTop: 2 },
  chevron: { fontSize: 20, color: colors.tertiaryLabel, marginLeft: 8 },
});