import { useNav } from '@/ui/nav';
import { Stack } from 'expo-router';

export default function SellLayout() {
  const { stackScreen } = useNav();
  return <Stack screenOptions={{ ...stackScreen, title: '', headerBackTitle: 'Back' }} />;
}
