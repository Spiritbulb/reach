import { largeTitle, stackScreen } from '@/ui/nav';
import { Stack } from 'expo-router';

export default function DeliverLayout() {
  return (
    <Stack screenOptions={stackScreen}>
      <Stack.Screen name="index" options={{ title: '', headerBackTitle: 'Back' }} />
      <Stack.Screen name="dashboard" options={{ ...largeTitle, title: 'My store', headerBackVisible: false }} />
      <Stack.Screen name="products/index" options={{ ...largeTitle, title: 'Products', headerBackTitle: 'Back' }} />
      <Stack.Screen name="products/[id]" options={{ title: 'Edit product', headerBackTitle: 'Products' }} />
    </Stack>
  );
}
