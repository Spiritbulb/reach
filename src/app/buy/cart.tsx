import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../components/header';
import { useCart } from '../../lib/CartContext';
import { mockStkPush } from '../../lib/payments';
import { ReachAPI } from '../../lib/reach';
import { colors } from '../_theme';

type ModalState =
  | { kind: 'none' }
  | { kind: 'sending'; phone: string }
  | { kind: 'success'; message: string }
  | { kind: 'failed'; message: string };

export default function Cart() {
  const router = useRouter();
  const { cart, setCartLine, clearCart } = useCart();
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState(false);
  const [modal, setModal] = useState<ModalState>({ kind: 'none' });

  const subtotal = cart.reduce((sum, l) => sum + l.product.buyerPrice * l.qty, 0);
  // Service fee is already folded into buyerPrice per-item via storeConfig's
  // markup for escrow stores, so we don't add it again here — kept simple
  // for a single-store v0. Revisit once there's more than one store/model.
  const total = subtotal;

  async function checkout() {
    if (!/^0\d{9}$/.test(phone.trim())) {
      setPhoneError(true);
      return;
    }
    setPhoneError(false);
    setModal({ kind: 'sending', phone });
    const result = await mockStkPush(phone, total);
    if (!result.success) {
      setModal({ kind: 'failed', message: result.message });
      return;
    }
    try {
      await ReachAPI.createOrder({ phone, cart });
      clearCart();
      setModal({ kind: 'success', message: result.message });
    } catch (e: any) {
      setModal({ kind: 'failed', message: `Payment received but saving the order failed: ${e.message}` });
    }
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {cart.length > 0 ? (
        <Header title="Ready to checkout?" />
      ): (
        <Header title="Uhh..." />
      )}

      {cart.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>There's nothing here</Text>
          <Text style={styles.emptyBody}>You should really consider adding products to your cart.</Text>
        </View>
      ) : (
        <FlatList
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          data={cart}
          keyExtractor={(l) => l.product.id}
          ListHeaderComponent={<Text style={styles.sectionHeader}>ITEMS</Text>}
          renderItem={({ item, index }) => (
            <View
              style={[
                styles.card,
                index === 0 && styles.cardTop,
                index === cart.length - 1 && styles.cardBottom,
                index !== cart.length - 1 && styles.cardDivider,
              ]}
            >
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.productName} numberOfLines={1}>
                  {item.product.name}
                </Text>
                <Text style={styles.productPrice}>KES {item.product.buyerPrice.toLocaleString()}</Text>
              </View>
              <View style={styles.stepper}>
                <Pressable
                  style={({ pressed }) => [styles.stepperBtn, pressed && { opacity: 0.5 }]}
                  onPress={() => setCartLine(item.product.id, item.qty - 1)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.stepperGlyph}>&minus;</Text>
                </Pressable>
                <Text style={styles.stepperQty}>{item.qty}</Text>
                <Pressable
                  style={({ pressed }) => [styles.stepperBtn, pressed && { opacity: 0.5 }]}
                  onPress={() => setCartLine(item.product.id, item.qty + 1)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Text style={styles.stepperGlyph}>+</Text>
                </Pressable>
              </View>
            </View>
          )}
          ListFooterComponent={
            <View style={{ marginTop: 24 }}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total</Text>
                <Text style={styles.summaryValue}>KES {total.toLocaleString()}</Text>
              </View>

              <Text style={[styles.sectionHeader, { marginTop: 24 }]}>M-PESA NUMBER</Text>
              <View style={styles.inputCard}>
                <TextInput
                  style={styles.input}
                  placeholder="07XX XXX XXX"
                  placeholderTextColor={colors.secondaryLabel}
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                />
              </View>
              {phoneError && <Text style={styles.fieldError}>Enter a valid phone number.</Text>}

              <Pressable
                style={({ pressed }) => [styles.primaryBtn, pressed && { opacity: 0.85 }]}
                onPress={checkout}
              >
                <Text style={styles.primaryBtnText}>Pay KES {total.toLocaleString()}</Text>
              </Pressable>
            </View>
          }
        />
      )}

      <Modal visible={modal.kind !== 'none'} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalBox}>
            {modal.kind === 'sending' && (
              <>
                <ActivityIndicator color={colors.tint} style={{ marginBottom: 16 }} />
                <Text style={styles.modalBody}>Sending STK push to {modal.phone}&hellip;</Text>
              </>
            )}
            {modal.kind === 'success' && (
              <>
                <Text style={styles.modalTitle}>Order placed</Text>
                <Text style={styles.modalBody}>{modal.message}</Text>
                <View style={styles.modalDivider} />
                <Pressable
                  onPress={() => {
                    setModal({ kind: 'none' });
                    router.replace('/buy');
                  }}
                  style={styles.modalActionArea}
                >
                  <Text style={styles.modalAction}>Done</Text>
                </Pressable>
              </>
            )}
            {modal.kind === 'failed' && (
              <>
                <Text style={[styles.modalTitle, { color: colors.destructive }]}>Payment failed</Text>
                <Text style={styles.modalBody}>{modal.message}</Text>
                <View style={styles.modalDivider} />
                <Pressable onPress={() => setModal({ kind: 'none' })} style={styles.modalActionArea}>
                  <Text style={styles.modalAction}>Try again</Text>
                </Pressable>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },

  sectionHeader: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.secondaryLabel,
    letterSpacing: 0.2,
    marginLeft: 4,
    marginBottom: 6,
  },

  emptyState: { alignItems: 'center', paddingTop: 80, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: colors.label, marginBottom: 4 },
  emptyBody: { fontSize: 15, color: colors.secondaryLabel, textAlign: 'center' },

  card: {
    backgroundColor: colors.card,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  cardTop: { borderTopLeftRadius: 12, borderTopRightRadius: 12 },
  cardBottom: { borderBottomLeftRadius: 12, borderBottomRightRadius: 12 },
  cardDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },

  productName: { fontSize: 16, fontWeight: '500', color: colors.label },
  productPrice: { fontSize: 14, color: colors.secondaryLabel, marginTop: 2 },

  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2F2F7',
    borderRadius: 8,
    height: 32,
  },
  stepperBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  stepperGlyph: { fontSize: 17, color: colors.muted, fontWeight: '600' },
  stepperQty: { minWidth: 20, textAlign: 'center', fontSize: 15, fontWeight: '600', color: colors.tint },

  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  summaryLabel: { fontSize: 17, fontWeight: '600', color: colors.label },
  summaryValue: { fontSize: 17, fontWeight: '600', color: colors.tint },

  inputCard: { backgroundColor: colors.card, borderRadius: 12, overflow: 'hidden' },
  input: { fontSize: 17, color: colors.label, paddingHorizontal: 14, paddingVertical: 12 },
  fieldError: { color: colors.destructive, fontSize: 13, marginTop: 6, marginLeft: 4 },

  primaryBtn: {
    backgroundColor: colors.tint,
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 20,
  },
  primaryBtnText: { fontSize: 17, fontWeight: '600', color: '#fff' },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalBox: {
    backgroundColor: colors.card,
    borderRadius: 14,
    paddingTop: 20,
    paddingHorizontal: 20,
    width: '100%',
    maxWidth: 300,
    alignItems: 'center',
    overflow: 'hidden',
  },
  modalTitle: { fontSize: 17, fontWeight: '600', color: colors.label, marginBottom: 6, textAlign: 'center' },
  modalBody: { fontSize: 14, color: colors.secondaryLabel, textAlign: 'center', paddingBottom: 20 },
  modalDivider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, width: '100%' },
  modalActionArea: { paddingVertical: 12, width: '100%', alignItems: 'center' },
  modalAction: { fontSize: 17, fontWeight: '600', color: colors.tint },
});