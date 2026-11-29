import { useStoreRole } from '@/lib/useStoreRole';
import { useToDeliverCount } from '@/lib/toDeliverCount';
import { useColors } from '@/ui';
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';

// The seller side: Orders, Products, Store (owners only) and Account. Detail screens are pushed over
// these by the stack in ../_layout.tsx.
export default function SellerTabs() {
  const color = useColors();
  const { owner } = useStoreRole();
  const toDeliver = useToDeliverCount();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: color.bg },
        headerTintColor: color.tint,
        headerTitleStyle: { color: color.label },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: color.bg },
        tabBarStyle: { backgroundColor: color.bg, borderTopColor: color.separator },
        tabBarActiveTintColor: color.tint,
        tabBarInactiveTintColor: color.secondary,
      }}
    >
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarIcon: ({ color: tint, size }) => <Ionicons name="receipt" size={size} color={tint} />,
          tabBarBadge: toDeliver > 0 ? toDeliver : undefined,
        }}
      />
      <Tabs.Screen name="products" options={{ title: 'Products', tabBarIcon: ({ color: tint, size }) => <Ionicons name="cube" size={size} color={tint} /> }} />
      <Tabs.Screen
        name="store"
        options={{ title: 'Store', tabBarIcon: ({ color: tint, size }) => <Ionicons name="storefront" size={size} color={tint} />, href: owner ? undefined : null }}
      />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: ({ color: tint, size }) => <Ionicons name="person-circle" size={size} color={tint} /> }} />
    </Tabs>
  );
}
