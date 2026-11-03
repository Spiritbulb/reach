import { stackScreen } from '@/ui/nav';
import { Stack } from 'expo-router';

export default function ShopAuthLayout() {
  return (
    <Stack screenOptions={{ ...stackScreen, title: '', headerBackTitle: 'Back' }}>
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="sign-up" />
      <Stack.Screen name="reset" options={{ presentation: 'modal' }} />
    </Stack>
  );
}
