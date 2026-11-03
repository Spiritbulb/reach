import { stackScreen } from '@/ui/nav';
import { Stack } from 'expo-router';

export default function SellLayout() {
  return <Stack screenOptions={{ ...stackScreen, title: '', headerBackTitle: 'Back' }} />;
}
