import { useNav } from '@/ui/nav';
import { Stack } from 'expo-router';

export default function ShopAuthLayout() {
  const { stackScreen } = useNav();
  return (
    <Stack screenOptions={{ ...stackScreen, title: '', headerBackTitle: 'Back' }}>
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="sign-up" />
      <Stack.Screen name="reset" options={{ presentation: 'modal' }} />
    </Stack>
  );
}
