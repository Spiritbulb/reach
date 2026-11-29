import { useNav } from '@/ui/nav';
import { Stack } from 'expo-router';

export default function AdminLayout() {
  const { largeTitle, stackScreen } = useNav();
  return (
    <Stack screenOptions={stackScreen}>
      <Stack.Screen name="index" options={{ ...largeTitle, title: 'Reach admin', headerBackVisible: false }} />
      <Stack.Screen name="stores" options={{ ...largeTitle, title: 'Stores', headerBackTitle: 'Admin' }} />
      <Stack.Screen name="store/[id]" options={{ title: '', headerBackTitle: 'Stores' }} />
      <Stack.Screen name="money" options={{ ...largeTitle, title: 'Money', headerBackTitle: 'Admin' }} />
      <Stack.Screen name="areas" options={{ ...largeTitle, title: 'Areas', headerBackTitle: 'Admin' }} />
    </Stack>
  );
}
