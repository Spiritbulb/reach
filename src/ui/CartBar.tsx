import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCart } from '@/lib/CartContext';
import { kes, radius, space, Text, useColors } from './index';

/** Floating "View cart" bar, like the App Store's purchase bar: visible only when the cart has items. */
export function CartBar() {
  const color = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { cart, count } = useCart();
  if (count === 0) return null;
  const total = cart.reduce((n, l) => n + l.product.buyerPrice * l.qty, 0);
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: space.lg, right: space.lg, bottom: Math.max(insets.bottom, space.md) }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View cart, ${count} items`}
        onPress={() => {
          router.push('/buy/cart');
        }}
        style={({ pressed }) => ({
          backgroundColor: color.tintFill,
          borderRadius: radius.lg,
          paddingVertical: space.md + 2,
          paddingHorizontal: space.lg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: pressed ? 0.85 : 1,
          shadowColor: '#000',
          shadowOpacity: 0.4,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 8,
        })}
      >
        <Text variant="headline" style={{ color: color.onTint }}>View cart · {count} item{count === 1 ? '' : 's'}</Text>
        <Text variant="headline" style={{ color: color.onTint }}>{kes(total)}</Text>
      </Pressable>
    </View>
  );
}
