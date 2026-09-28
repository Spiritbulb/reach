import { CartProvider } from '@/lib/CartContext';
import { Stack } from 'expo-router';

export default function BuyLayout() {
  return <CartProvider>
  <Stack screenOptions={{ headerShown: false }} />
  </CartProvider>;
}
