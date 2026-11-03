import { largeTitle, stackScreen } from '@/ui/nav';
import { Stack } from 'expo-router';

export default function DeliverLayout() {
  return (
    <Stack screenOptions={stackScreen}>
      <Stack.Screen name="index" options={{ title: '', headerBackTitle: 'Back' }} />
      <Stack.Screen name="dashboard" options={{ ...largeTitle, title: 'My store', headerBackVisible: false }} />
      <Stack.Screen name="products/index" options={{ ...largeTitle, title: 'Products', headerBackTitle: 'Back' }} />
      <Stack.Screen name="products/[id]" options={{ title: 'Edit product', headerBackTitle: 'Products' }} />
      <Stack.Screen name="products/new" options={{ title: 'New product', headerBackTitle: 'Products' }} />
      <Stack.Screen name="web-orders" options={{ ...largeTitle, title: 'Web orders', headerBackTitle: 'Back' }} />
      <Stack.Screen name="branding" options={{ title: 'Branding', headerBackTitle: 'Back' }} />
      <Stack.Screen name="store" options={{ title: 'Delivery and payouts', headerBackTitle: 'Back' }} />
      <Stack.Screen name="keys" options={{ ...largeTitle, title: 'Staff keys', headerBackTitle: 'Back' }} />
      <Stack.Screen name="analytics" options={{ ...largeTitle, title: 'Analytics', headerBackTitle: 'Back' }} />
    </Stack>
  );
}
