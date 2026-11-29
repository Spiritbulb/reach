import { useStoreRole } from '@/lib/useStoreRole';
import { useToDeliverCount } from '@/lib/toDeliverCount';
import { useReportTabBarHeight } from '@/lib/tabBarHeight';
import { useColors } from '@/ui';
import { Ionicons } from '@expo/vector-icons';
import { Tabs, useBottomTabBarHeight } from 'expo-router/js-tabs';
import type { ReactNode } from 'react';

// Rendered inside each tab screen (where the tab bar height is known) to share it with the offline
// pill, which lives outside the tab navigator.
function ReportTabBarHeight({ children }: { children: ReactNode }) {
  useReportTabBarHeight(useBottomTabBarHeight());
  return children;
}

// The seller side: Orders, Products, Store (owners only) and Account. Detail screens are pushed over
// these by the stack in ../_layout.tsx.
export default function SellerTabs() {
  const color = useColors();
  const { owner } = useStoreRole();
  const toDeliver = useToDeliverCount();
  return (
    <Tabs
      screenLayout={({ children }) => <ReportTabBarHeight>{children}</ReportTabBarHeight>}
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
