import { Header } from '@/components/header';
import { useFocusEffect, useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CourierSession, ReachAPI, ReachOrder } from '../../lib/reach';
import { colors, type as t } from '../_theme';

const SESSION_KEY = 'reach_courier_session';

export default function Dashboard() {
  const router = useRouter();
  const [session, setSession] = useState<CourierSession | null>(null);
  const [orders, setOrders] = useState<ReachOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    if (!raw) {
      router.replace('/deliver');
      return;
    }
    const s: CourierSession = JSON.parse(raw);
    setSession(s);
    setOrders(await ReachAPI.getOrdersForVendor(s.vendorId));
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

  async function deliver(orderId: string) {
    await ReachAPI.markDelivered(orderId);
    load();
  }

  async function signOut() {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    router.replace('/deliver');
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <Header hideBackLabel/>

      {session && (
        <View style={styles.sessionInfo}>
          <Text style={styles.vendorName}>{session.vendorName}</Text>
          <Text style={styles.signedInAs}>Signed in as {session.label}</Text>
        </View>
      )}

      <Pressable onPress={() => router.push('/deliver/products')} style={{ paddingHorizontal: 20, marginBottom: 12 }}>
  <Text style={{ color: colors.tint, fontWeight: '600' }}>Edit my products →</Text>
</Pressable>

      {loading && <ActivityIndicator style={{ marginTop: 40 }} color={colors.tint} />}

      {!loading && (
        <FlatList
          contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
          data={orders}
          keyExtractor={(o) => o.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.tint} />}
          ListHeaderComponent={orders.length > 0 ? <Text style={styles.sectionHeader}>ORDERS</Text> : null}
          ListEmptyComponent={<Text style={styles.empty}>No orders yet. New orders will show up here.</Text>}
          renderItem={({ item }) => {
            const delivered = item.fulfillment_status === 'fulfilled';
            return (
              <View style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.orderNumber}>{item.order_number}</Text>
                  <View style={[styles.pill, delivered && styles.pillDone]}>
                    <Text style={[styles.pillText, delivered && styles.pillTextDone]}>
                      {delivered ? 'delivered' : 'pending'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.items}>{item.items.map((i) => `${i.quantity}× ${i.title}`).join(', ')}</Text>
                {!delivered && (
                  <Pressable
                    style={({ pressed }) => [styles.markBtn, pressed && { opacity: 0.85 }]}
                    onPress={() => deliver(item.id)}
                  >
                    <Text style={styles.markBtnText}>Mark delivered</Text>
                  </Pressable>
                )}
              </View>
            );
          }}
        />
      )}

      <Pressable onPress={signOut} style={{ padding: 20 }}>
        <Text style={styles.signOut}>Sign out</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16 },
  back: { color: colors.label, fontSize: 15 },
  brand: { ...t.display, fontSize: 17, color: colors.label },
  sessionInfo: { paddingHorizontal: 20, marginBottom: 8 },
  vendorName: { fontSize: 20, fontWeight: '700', color: colors.label },
  signedInAs: { color: colors.secondaryLabel, fontSize: 14, marginTop: 2 },
  sectionHeader: { fontSize: 13, fontWeight: '400', color: colors.secondaryLabel, letterSpacing: 0.2, marginLeft: 4, marginBottom: 6 },
  empty: { textAlign: 'center', color: colors.secondaryLabel, marginTop: 40 },
  card: { backgroundColor: colors.card, borderRadius: 12, padding: 16, marginBottom: 12 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderNumber: { fontWeight: '700', color: colors.label, fontSize: 15 },
  pill: { backgroundColor: 'rgba(192,178,67,0.16)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  pillDone: { backgroundColor: colors.separator },
  pillText: { fontSize: 12, fontWeight: '600', color: colors.tint },
  pillTextDone: { color: colors.secondaryLabel },
  items: { color: colors.secondaryLabel, fontSize: 14, marginVertical: 8 },
  markBtn: { backgroundColor: colors.tint, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14, alignSelf: 'flex-start' },
  markBtnText: { color: '#fff', fontWeight: '600' },
  signOut: { color: colors.secondaryLabel, textAlign: 'center' },
});