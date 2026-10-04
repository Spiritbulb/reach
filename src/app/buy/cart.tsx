import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../components/header';
import { useCart } from '../../lib/CartContext';
import { ReachAPI } from '../../lib/reach';
import { colors } from '../_theme';

// Must match serviceFeeKes on the server (lib/reach/store-config.ts). The server
// is the authority on what is charged; this only keeps the screen honest.
const SERVICE_FEE_KES = 3;

type ModalState =
  | { kind: 'none' }
  | { kind: 'confirm' }
  | { kind: 'waiting'; phone: string }
  | { kind: 'success'; orderNumber: string | null }
  | { kind: 'pending' }
  | { kind: 'failed'; title: string; message: string };

const FAIL_MESSAGES: Record<string, string> = {
  failed: 'The payment did not go through. You were not charged.',
  cancelled: 'You cancelled the request on your phone. You were not charged.',
  expired: 'The request timed out before you entered your PIN. You were not charged.',
};

export default function Cart() {
  const router = useRouter();
  const { cart, setCartLine, clearCart } = useCart();
  const [phone, setPhone] = useState('');
  const [phoneError, setPhoneError] = useState(false);
  const [modal, setModal] = useState<ModalState>({ kind: 'none' });

  const subtotal = cart.reduce((sum, l) => sum + l.product.buyerPrice * l.qty, 0);
  const total = subtotal + SERVICE_FEE_KES;
  const cleanPhone = phone.replace(/\s+/g, '');

  function askToConfirm() {
    if (!/^0\d{9}$/.test(cleanPhone)) {
      setPhoneError(true);
      return;
    }
    setPhoneError(false);
    setModal({ kind: 'confirm' });
  }

  async function pay() {
    setModal({ kind: 'waiting', phone: cleanPhone });
    try {
      const { orderId, orderNumber } = await ReachAPI.createOrder({ phone: cleanPhone, cart });
      const status = await ReachAPI.waitForPayment(orderId);

      if (status === 'success') {
        clearCart(); // only clear once we know they paid
        setModal({ kind: 'success', orderNumber });
      } else if (status === 'pending') {
        setModal({ kind: 'pending' });
      } else {
        setModal({ kind: 'failed', title: 'Payment failed', message: FAIL_MESSAGES[status] ?? FAIL_MESSAGES.failed });
      }
    } catch (e: any) {
      // Server-side problems (item sold out, bad request, network): nothing was charged
      setModal({ kind: 'failed', title: "Couldn't place order", message: e?.message ?? 'Something went wrong. Try again.' });
    }
  }

  function confirmClear() {
    Alert.alert('Clear cart?', 'This removes everything from your cart.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearCart },
    ]);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {cart.length > 0 ? <Header title="Ready to checkout?" /> : <Header title="Uhh..." />}

      {cart.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>There's nothing here</Text>
          <Text style={styles.emptyBody}>You should really consider adding products to your cart.</Text>
        </View>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <FlatList
            contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
            data={cart}
            keyExtractor={(l) => l.product.id}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              <View style={styles.listHeader}>
                <Text style={styles.sectionHeaderInline}>ITEMS</Text>
                <Pressable onPress={confirmClear} hitSlop={10}>
                  <Text style={styles.clearText}>Clear cart</Text>
                </Pressable>
              </View>
            }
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
                  <Pressable onPress={() => setCartLine(item.product.id, 0)} hitSlop={8} style={{ marginTop: 6 }}>
                    <Text style={styles.removeText}>Remove</Text>
                  </Pressable>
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
                <View style={styles.summaryCard}>
                  <View style={styles.summaryLine}>
                    <Text style={styles.summarySub}>Subtotal</Text>
                    <Text style={styles.summarySub}>KES {subtotal.toLocaleString()}</Text>
                  </View>
                  <View style={styles.summaryLine}>
                    <Text style={styles.summarySub}>Service fee</Text>
                    <Text style={styles.summarySub}>KES {SERVICE_FEE_KES}</Text>
                  </View>
                  <View style={[styles.summaryLine, styles.summaryTotalLine]}>
                    <Text style={styles.summaryLabel}>Total</Text>
                    <Text style={styles.summaryValue}>KES {total.toLocaleString()}</Text>
                  </View>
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
                  onPress={askToConfirm}
                >
                  <Text style={styles.primaryBtnText}>Pay KES {total.toLocaleString()}</Text>
                </Pressable>
              </View>
            }
          />
        </KeyboardAvoidingView>
      )}

      <Modal
        visible={modal.kind !== 'none'}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (modal.kind === 'confirm' || modal.kind === 'failed' || modal.kind === 'pending') {
            setModal({ kind: 'none' });
          } else if (modal.kind === 'success') {
            setModal({ kind: 'none' });
            router.replace('/buy');
          }
          // 'waiting' stays locked so nobody bails mid-payment
        }}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => {
            if (modal.kind === 'confirm' || modal.kind === 'failed' || modal.kind === 'pending') {
              setModal({ kind: 'none' });
            }
          }}
        >
          <Pressable style={styles.modalBox} onPress={() => {}}>
            {modal.kind === 'confirm' && (
              <>
                <Text style={styles.modalTitle}>Confirm payment</Text>
                <Text style={styles.modalBody}>
                  Pay KES {total.toLocaleString()} from {cleanPhone}? You'll get an M-Pesa prompt to enter your PIN.
                </Text>
                <View style={styles.modalDivider} />
                <View style={styles.modalRow}>
                  <Pressable onPress={() => setModal({ kind: 'none' })} style={styles.modalHalf}>
                    <Text style={[styles.modalAction, { color: colors.secondaryLabel }]}>Cancel</Text>
                  </Pressable>
                  <View style={styles.modalVDivider} />
                  <Pressable onPress={pay} style={styles.modalHalf}>
                    <Text style={styles.modalAction}>Pay</Text>
                  </Pressable>
                </View>
              </>
            )}
            {modal.kind === 'waiting' && (
              <>
                <ActivityIndicator color={colors.tint} style={{ marginBottom: 16 }} />
                <Text style={styles.modalBody}>
                  Check {modal.phone} and enter your M-Pesa PIN. Don't close the app.
                </Text>
              </>
            )}
            {modal.kind === 'success' && (
              <>
                <Text style={styles.modalTitle}>Order placed</Text>
                <Text style={styles.modalBody}>
                  {modal.orderNumber ? `Payment received. Your order number is ${modal.orderNumber}.` : 'Payment received.'}
                </Text>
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
            {modal.kind === 'pending' && (
              <>
                <Text style={styles.modalTitle}>Still waiting</Text>
                <Text style={styles.modalBody}>
                  We haven't received your payment yet. If M-Pesa charged you, your order will be confirmed shortly. Please
                  don't pay again.
                </Text>
                <View style={styles.modalDivider} />
                <Pressable onPress={() => setModal({ kind: 'none' })} style={styles.modalActionArea}>
                  <Text style={styles.modalAction}>OK</Text>
                </Pressable>
              </>
            )}
            {modal.kind === 'failed' && (
              <>
                <Text style={[styles.modalTitle, { color: colors.destructive }]}>{modal.title}</Text>
                <Text style={styles.modalBody}>{modal.message}</Text>
                <View style={styles.modalDivider} />
                <Pressable onPress={() => setModal({ kind: 'none' })} style={styles.modalActionArea}>
                  <Text style={styles.modalAction}>Try again</Text>
                </Pressable>
              </>
            )}
          </Pressable>
        </Pressable>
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
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    marginHorizontal: 4,
  },
  sectionHeaderInline: { fontSize: 13, fontWeight: '400', color: colors.secondaryLabel, letterSpacing: 0.2 },
  clearText: { fontSize: 13, fontWeight: '600', color: colors.destructive },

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
  removeText: { fontSize: 13, fontWeight: '600', color: colors.destructive },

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

  summaryCard: {
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  summaryTotalLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.separator,
    marginTop: 4,
    paddingTop: 10,
    paddingBottom: 8,
  },
  summarySub: { fontSize: 15, color: colors.secondaryLabel },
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
  modalRow: { flexDirection: 'row', width: '100%', alignItems: 'stretch' },
  modalHalf: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  modalVDivider: { width: StyleSheet.hairlineWidth, backgroundColor: colors.separator },
});