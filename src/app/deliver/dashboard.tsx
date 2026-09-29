import { Header } from '@/components/header';
import { useFocusEffect, useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CourierSession, ReachAPI, ReachOrder } from '../../lib/reach';
import { colors } from '../_theme';

const SESSION_KEY = 'reach_courier_session';

// `total` and `created_at` are optional: add them to ReachOrder + the query to show them.
type OrderView = ReachOrder & { total?: number | string; created_at?: string };

function timeAgo(iso?: string) {
  if (!iso) return '';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  return `${Math.round(hrs / 24)} d ago`;
}

export default function Dashboard() {
  const router = useRouter();
  const [session, setSession] = useState<CourierSession | null>(null);
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    if (!raw) {
      router.replace('/deliver');
      return;
    }
    const s: CourierSession = JSON.parse(raw);
    setSession(s);
    setOrders((await ReachAPI.getOrdersForVendor(s.vendorId)) as OrderView[]);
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

  function confirmDeliver(order: OrderView) {
    Alert.alert('Mark as delivered?', `${order.order_number} will move to delivered.`, [
      { text: 'Not yet', style: 'cancel' },
      {
        text: 'Yes, delivered',
        onPress: async () => {
          setBusyId(order.id);
          try {
            await ReachAPI.markDelivered(order.id);
            await load();
          } finally {
            setBusyId(null);
          }
        },
      },
    ]);
  }

  async function signOut() {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    router.replace('/deliver');
  }

  // pending first, delivered after
  const sorted = useMemo(() => {
    const isDone = (o: OrderView) => o.fulfillment_status === 'fulfilled';
    return [...orders].sort((a, b) => Number(isDone(a)) - Number(isDone(b)));
  }, [orders]);
  const pendingCount = orders.filter((o) => o.fulfillment_status !== 'fulfilled').length;
  const doneCount = orders.length - pendingCount;

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <Header hideBackLabel />

      <FlatList
        contentContainerStyle={styles.list}
        data={loading ? [] : sorted}
        keyExtractor={(o) => o.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.tint} />}
        ListHeaderComponent={
          <View>
            {session && (
              <View style={styles.hero}>
                <Text style={styles.vendorName}>{session.vendorName}</Text>
                <Text style={styles.signedInAs}>Signed in as {session.label}</Text>
              </View>
            )}

            <View style={styles.statsRow}>
              <View style={[styles.stat, pendingCount > 0 && styles.statActive]}>
                <Text style={[styles.statNum, pendingCount > 0 && { color: colors.tint }]}>{pendingCount}</Text>
                <Text style={styles.statLabel}>To deliver</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statNum}>{doneCount}</Text>
                <Text style={styles.statLabel}>Delivered</Text>
              </View>
            </View>

            <Pressable
              onPress={() => router.push('/deliver/products')}
              style={({ pressed }) => [styles.productsRow, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.productsText}>Edit my products</Text>
              <Text style={styles.chevron}>›</Text>
            </Pressable>

            {loading && <ActivityIndicator style={{ marginTop: 32 }} color={colors.tint} />}
            {!loading && orders.length > 0 && <Text style={styles.sectionHeader}>Orders</Text>}
          </View>
        }
        ListEmptyComponent={
          loading ? null : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No orders yet</Text>
              <Text style={styles.empty}>New orders show up here. Pull down to refresh.</Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const delivered = item.fulfillment_status === 'fulfilled';
          const count = item.items.reduce((n, i) => n + i.quantity, 0);
          return (
            <View style={[styles.card, delivered && styles.cardDone]}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.orderNumber} numberOfLines={1}>{item.order_number}</Text>
                  <Text style={styles.meta}>
                    {count} item{count === 1 ? '' : 's'}
                    {item.created_at ? `  •  ${timeAgo(item.created_at)}` : ''}
                  </Text>
                </View>
                <View style={[styles.pill, delivered && styles.pillDone]}>
                  <Text style={[styles.pillText, delivered && styles.pillTextDone]}>
                    {delivered ? 'Delivered' : 'Pending'}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              {item.items.map((i, idx) => (
                <View key={idx} style={styles.itemRow}>
                  <Text style={styles.itemQty}>{i.quantity}×</Text>
                  <Text style={styles.itemTitle} numberOfLines={1}>{i.title}</Text>
                </View>
              ))}

              {item.total != null && (
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Total</Text>
                  <Text style={styles.totalValue}>KES {Number(item.total).toLocaleString()}</Text>
                </View>
              )}

              {!delivered && (
                <Pressable
                  disabled={busyId === item.id}
                  style={({ pressed }) => [styles.markBtn, (pressed || busyId === item.id) && { opacity: 0.8 }]}
                  onPress={() => confirmDeliver(item)}
                >
                  {busyId === item.id ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.markBtnText}>Mark delivered</Text>
                  )}
                </Pressable>
              )}
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  list: { padding: 16, paddingBottom: 32 },

  hero: { paddingHorizontal: 4, marginBottom: 16 },
  vendorName: { fontSize: 26, fontWeight: '800', color: colors.label, letterSpacing: -0.3 },
  signedInAs: { color: colors.secondaryLabel, fontSize: 14, marginTop: 2 },

  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  stat: { flex: 1, backgroundColor: colors.card, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16 },
  statActive: { borderWidth: 1, borderColor: 'rgba(192,178,67,0.5)' },
  statNum: { fontSize: 28, fontWeight: '800', color: colors.label },
  statLabel: { fontSize: 13, color: colors.secondaryLabel, marginTop: 2 },

  productsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  productsText: { color: colors.action, fontWeight: '600', fontSize: 15 },
  chevron: { color: colors.tint, fontSize: 22, lineHeight: 22 },

  sectionHeader: { fontSize: 15, fontWeight: '700', color: colors.label, marginLeft: 4, marginBottom: 10 },

  emptyBox: { alignItems: 'center', marginTop: 24, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: colors.label, marginBottom: 4 },
  empty: { textAlign: 'center', color: colors.secondaryLabel },

  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, marginBottom: 12 },
  cardDone: { opacity: 0.65 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  orderNumber: { fontWeight: '700', color: colors.label, fontSize: 15 },
  meta: { color: colors.secondaryLabel, fontSize: 13, marginTop: 2 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginVertical: 12 },

  itemRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  itemQty: { width: 32, color: colors.tint, fontWeight: '700', fontSize: 14 },
  itemTitle: { flex: 1, color: colors.label, fontSize: 15 },

  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  totalLabel: { color: colors.secondaryLabel, fontSize: 14 },
  totalValue: { color: colors.label, fontWeight: '700', fontSize: 15 },

  pill: { backgroundColor: 'rgba(192,178,67,0.16)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillDone: { backgroundColor: colors.separator },
  pillText: { fontSize: 12, fontWeight: '600', color: colors.tint },
  pillTextDone: { color: colors.secondaryLabel },

  markBtn: {
    backgroundColor: colors.tint,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  markBtnText: { color: '#fff', fontWeight: '700', fontSize: 15 },

  signOutBtn: { padding: 20 },
  signOut: { color: colors.secondaryLabel, textAlign: 'center' },
});