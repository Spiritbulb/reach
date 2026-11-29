import { AreaProvider } from '@/lib/area';
import { CartProvider } from '@/lib/CartContext';
import { useNav } from '@/ui/nav';
import { Stack } from 'expo-router';

export default function BuyLayout() {
  const { largeTitle, stackScreen } = useNav();
  return (
    <AreaProvider>
      <CartProvider>
        <Stack screenOptions={stackScreen}>
          <Stack.Screen name="index" options={{ ...largeTitle, title: 'Reach', headerBackVisible: false }} />
          <Stack.Screen name="area" options={{ presentation: 'modal', title: 'Where are you?' }} />
          <Stack.Screen name="[id]" options={{ title: '', headerBackTitle: 'Back' }} />
          <Stack.Screen name="cart" options={{ title: 'Cart', headerBackTitle: 'Back' }} />
          <Stack.Screen name="store/[slug]" options={{ title: '', headerBackTitle: 'Back' }} />
          <Stack.Screen name="account" options={{ ...largeTitle, title: 'Account', headerBackTitle: 'Back' }} />
          <Stack.Screen name="orders/[number]" options={{ title: 'Order', headerBackTitle: 'Back' }} />
        </Stack>
      </CartProvider>
    </AreaProvider>
  );
}
