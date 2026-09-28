import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useRef, useState } from 'react';
import {
    Animated,
    Easing,
    Image,
    Linking,
    Modal,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, type as t } from '../app/_theme';

const SUPPORT_URL = 'https://wa.me/thatbush';

type Props = {
  /** Large title shown below the nav bar, iOS-style. Omit for a bar-only header. */
  title?: string;
  /** Overrides the default router.back() behavior. */
  onBack?: () => void;
  /** Label for the back control. Defaults to "Back". */
  backLabel?: string;
  /** Back button on/off */
  hideBackLabel?: boolean;
  /** Custom control on the right. Replaces the menu unless showMenu is set. */
  right?: React.ReactNode;
  /** Logo width in points; height scales automatically. */
  logoWidth?: number;
  /** Shows a cart icon with a count badge, and calls this when tapped. */
  onCartPress?: () => void;
  /** Number shown on the cart badge. Hidden at 0. */
  cartCount?: number;
  /** Show the menu (logout/support) even when a cart or custom right slot is used. */
  showMenu?: boolean;
};

export function Header({
  title,
  onBack,
  backLabel = 'Back',
  hideBackLabel,
  right,
  logoWidth = 102,
  onCartPress,
  cartCount = 0,
  showMenu,
}: Props) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;

  const showBack = !hideBackLabel && !!router.canGoBack();
  const menuVisible = showMenu ?? (!onCartPress && !right);

  function toggle(next: boolean) {
    if (next) {
      setOpen(true);
      Animated.timing(anim, {
        toValue: 1,
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(anim, {
        toValue: 0,
        duration: 120,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(() => setOpen(false));
    }
  }

  async function onSupport() {
    toggle(false);
    Linking.openURL(SUPPORT_URL).catch(() => {});
  }

  async function onLogout() {
    toggle(false);
    // TODO: call your real sign-out from '@/lib/auth' here if you have one
    await SecureStore.deleteItemAsync('reach_role');
    await SecureStore.deleteItemAsync('reach_courier_session');
    router.replace('/');
  }

  return (
    <View>
      <View style={styles.navBar}>
        <View style={styles.side}>
          {showBack && (
            <Pressable
              hitSlop={12}
              onPress={onBack ?? (() => router.back())}
              style={styles.iconBtn}
              accessibilityLabel={backLabel}
            >
              <Ionicons name="chevron-back" size={24} color={colors.tint} />
            </Pressable>
          )}
        </View>

        <View style={styles.logoWrap} pointerEvents="none">
          <Image
            source={require('@/assets/images/logo.png')}
            resizeMode="contain"
            style={{ width: logoWidth, height: 40 }}
          />
        </View>

        <View style={[styles.side, styles.sideRight, styles.rightRow]}>
          {onCartPress && (
            <Pressable
              hitSlop={12}
              onPress={onCartPress}
              style={styles.iconBtn}
              accessibilityLabel="Cart"
            >
              <Ionicons name="cart-outline" size={24} color={colors.label} />
              {cartCount > 0 && (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
                </View>
              )}
            </Pressable>
          )}

          {!onCartPress && right}

          {menuVisible && (
            <Pressable
              hitSlop={12}
              onPress={() => toggle(true)}
              style={styles.iconBtn}
              accessibilityLabel="Menu"
            >
              <Ionicons name="ellipsis-horizontal" size={24} color={colors.label} />
            </Pressable>
          )}
        </View>
      </View>

      {title && (
        <View style={styles.titleBlock}>
          <Text style={t.title}>{title}</Text>
        </View>
      )}

      {/* Modal so the dropdown floats above everything and taps outside close it */}
      <Modal visible={open} transparent animationType="none" onRequestClose={() => toggle(false)} statusBarTranslucent>
        <Pressable style={StyleSheet.absoluteFill} onPress={() => toggle(false)}>
          <Animated.View
            style={[
              styles.menu,
              {
                top: insets.top + 60,
                opacity: anim,
                transform: [
                  { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) },
                  { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
                ],
              },
            ]}
          >
            <Pressable
              style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
              onPress={onSupport}
            >
              <Ionicons name="help-circle-outline" size={20} color={colors.label} />
              <Text style={styles.menuText}>Support</Text>
            </Pressable>

            <View style={styles.menuDivider} />

            <Pressable
              style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]}
              onPress={onLogout}
            >
              <Ionicons name="log-out-outline" size={20} color={colors.destructive} />
              <Text style={[styles.menuText, { color: colors.destructive }]}>Log out</Text>
            </Pressable>
          </Animated.View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  navBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 54,
  },
  side: { minWidth: 60, justifyContent: 'center' },
  sideRight: { alignItems: 'flex-end' },
  rightRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 6 },
  iconBtn: { padding: 4 },
  titleBlock: { paddingHorizontal: 16, paddingBottom: 8 },
  logoWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },

  cartBadge: {
    position: 'absolute',
    top: -2,
    right: -4,
    backgroundColor: colors.tint,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.bg,
  },
  cartBadgeText: { color: colors.bg, fontSize: 10, fontWeight: '700' },

  menu: {
    position: 'absolute',
    right: 16,
    minWidth: 180,
    backgroundColor: '#242424',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  menuItemPressed: { backgroundColor: 'rgba(255,255,255,0.06)' },
  menuText: { fontSize: 16, fontWeight: '500', color: colors.label },
  menuDivider: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.1)' },
});