import { orderStatusLabel } from '@/lib/order-status';
import { ReachAPI, ShopOrder } from '@/lib/reach';
import { ErrorState, kes, ListSkeleton, Pill, Row, Section, space, Text, useColors } from '@/ui';
import { ProductImage } from '@/ui/ProductImage';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

export default function ShopperOrder() {
  const color = useColors();
  const { number } = useLocalSearchParams<{ number: string }>();
  const [order, setOrder] = useState<ShopOrder | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    ReachAPI.getShopOrder(number)
      .then(({ order: o }) => {
        if (!active) return;
        setOrder(o);
        setError(null);
      })
      .catch((e) => active && setError(e instanceof Error ? e.message : 'Could not load this order'));
    return () => {
      active = false;
    };
  }, [number, attempt]);

  if (error) return <ErrorState message={error} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!order) return <ListSkeleton rows={4} />;

  const s = orderStatusLabel(order);
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentContainerStyle={{ padding: space.lg }}>
      <Stack.Screen options={{ title: order.orderNumber }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space.lg }}>
        <Text variant="title2">{kes(order.total)}</Text>
        <Pill label={s.label} tone={s.tone} />
      </View>
      <Text variant="footnote" tone="secondary" style={{ marginBottom: space.lg }}>
        Ordered {new Date(order.createdAt).toLocaleString()}
      </Text>

      <Section title="Items">
        {order.items.map((it, i) => (
          <Row
            key={`${it.title}-${i}`}
            title={it.title}
            subtitle={`${it.quantity} × ${kes(it.price)}`}
            left={<ProductImage uri={it.imageUrl ?? undefined} name={it.title} size={44} />}
            last={i === order.items.length - 1}
          />
        ))}
      </Section>

      {order.deliverTo ? (
        <Section title="Delivering to">
          <Row title={order.deliverTo.address ?? '—'} subtitle={order.deliverTo.area ?? undefined} last />
        </Section>
      ) : null}
    </ScrollView>
  );
}
