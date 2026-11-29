import { useArea } from '@/lib/area';
import { useCart } from '@/lib/CartContext';
import { normalizeKenyanPhone } from '@/lib/phone';
import { ReachAPI } from '@/lib/reach';
import { Banner, Button, EmptyState, Field, haptic, kes, radius, Row, Section, space, Text, useColors } from '@/ui';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';

// Must match serviceFeeKes on the server (lib/reach/store-config.ts). The server is the authority
// on what is charged; this only keeps the screen honest.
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
  const color = useColors();
  const router = useRouter();
  const { cart, setCartLine, clearCart } = useCart();
  const { selected, label } = useArea();
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [touched, setTouched] = useState(false);
  const [modal, setModal] = useState<ModalState>({ kind: 'none' });
  const addressRef = useRef<TextInput>(null);

  // Remember how to reach and find this buyer for next time; the account's M-Pesa number is the default.
  const accountPhone = useRef<string | null>(null); // the platform profile's mpesaPhone; null when signed out or unknown
  useEffect(() => {
    Promise.all([SecureStore.getItemAsync('reach_phone'), SecureStore.getItemAsync('reach_address')]).then(([p, a]) => {
      if (p) setPhone((cur) => cur || p);
      if (a) setAddress((cur) => cur || a);
    });
    ReachAPI.shopMe()
      .then((me) => {
        accountPhone.current = me.mpesaPhone ?? '';
        if (me.mpesaPhone) setPhone((cur) => cur || me.mpesaPhone!);
      })
      .catch(() => {});
  }, []);

  const subtotal = cart.reduce((sum, l) => sum + l.product.buyerPrice * l.qty, 0);
  const total = subtotal + SERVICE_FEE_KES;
  const phoneNorm = normalizeKenyanPhone(phone);
  const addressOk = address.trim().length >= 4;
  const valid = !!selected && !!phoneNorm && addressOk;

  function askToConfirm() {
    setTouched(true);
    if (!valid) {
      return;
    }
    setModal({ kind: 'confirm' });
  }

  async function pay() {
    if (!selected || !phoneNorm) return;
    setModal({ kind: 'waiting', phone: phoneNorm });
    try {
      const { orderNumber } = await ReachAPI.createOrder({ areaId: selected.id, address: address.trim(), phone: phoneNorm, cart });
      SecureStore.setItemAsync('reach_phone', phoneNorm).catch(() => {});
      // Signed-in shoppers: remember the number on their account too. Fire-and-forget; never affects the order.
      if (accountPhone.current !== null && accountPhone.current !== phoneNorm) {
        ReachAPI.updateShopMe({ mpesaPhone: phoneNorm }).then(() => { accountPhone.current = phoneNorm; }).catch(() => {});
      }
      SecureStore.setItemAsync('reach_address', address.trim()).catch(() => {});
      const status = await ReachAPI.waitForPayment(orderNumber);
      if (status === 'success') {
        haptic.success();
        clearCart(); // only clear once we know they paid
        setModal({ kind: 'success', orderNumber });
      } else if (status === 'pending') {
        setModal({ kind: 'pending' });
      } else {
        haptic.error();
        setModal({ kind: 'failed', title: 'Payment failed', message: FAIL_MESSAGES[status] ?? FAIL_MESSAGES.failed });
      }
    } catch (e: any) {
      // Server-side problems (item sold out, not delivered here, bad request, network): nothing was charged
      haptic.error();
      setModal({ kind: 'failed', title: 'Couldn’t place order', message: e?.message ?? 'Something went wrong. Try again.' });
    }
  }

  function confirmClear() {
    Alert.alert('Clear cart?', 'This removes everything from your cart.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearCart },
    ]);
  }

  if (cart.length === 0 && modal.kind === 'none') {
    return (
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        <EmptyState icon="bag-outline" title="Your cart is empty" body="Add something from a store near you." action={{ label: 'Browse stores', onPress: () => router.replace('/buy') }} />
      </View>
    );
  }

  const vendors = new Set(cart.map((l) => l.product.vendorId)).size;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 140 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Section title="Items">
          {cart.map((l, i) => (
            <Row
              key={l.product.id}
              title={l.product.name}
              subtitle={`${l.product.vendorName} · ${kes(l.product.buyerPrice)}`}
              last={i === cart.length - 1}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: color.surfaceRaised, borderRadius: radius.md }}>
                  <Pressable accessibilityLabel={`Remove one ${l.product.name}`} hitSlop={6} onPress={() => { setCartLine(l.product.id, l.qty - 1); }} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={l.qty === 1 ? 'trash-outline' : 'remove'} size={20} color={l.qty === 1 ? color.danger : color.tint} />
                  </Pressable>
                  <Text variant="headline" style={{ minWidth: 24, textAlign: 'center' }}>{l.qty}</Text>
                  <Pressable accessibilityLabel={`Add one ${l.product.name}`} hitSlop={6} onPress={() => { setCartLine(l.product.id, l.qty + 1); }} style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="add" size={20} color={color.tint} />
                  </Pressable>
                </View>
              }
            />
          ))}
        </Section>
        <Pressable onPress={confirmClear} hitSlop={10} style={{ alignSelf: 'flex-end', marginTop: -space.md, marginBottom: space.lg }}>
          <Text variant="footnote" tone="secondary">Clear cart</Text>
        </Pressable>

        {vendors > 1 && (
          <Banner tone="neutral" icon="bicycle" title={`Coming from ${vendors} stores`} body="Each store brings its own items, so they may arrive separately." />
        )}

        <Section title="Deliver to">
          <Row title={label || 'Choose an area'} subtitle="Delivery area" chevron last onPress={() => router.push('/buy/area')} />
        </Section>
        <Field
          label="Street, building or landmark"
          value={address}
          onChangeText={setAddress}
          placeholder="e.g. Sunrise Apartments, 3rd floor, near Shell"
          autoComplete="street-address"
          textContentType="fullStreetAddress"
          returnKeyType="next"
          onSubmitEditing={() => addressRef.current?.blur()}
          error={touched && !addressOk ? 'Add enough detail for the seller to find you.' : null}
        />
        <Field
          label="M-Pesa number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          hint="We send the payment request here. The seller may call it to find you."
          error={touched && !phoneNorm ? 'Enter a valid M-Pesa number, like 0712 345 678.' : null}
        />

        <Section title="Summary">
          <Row title="Subtotal" value={kes(subtotal)} />
          <Row title="Service fee" value={kes(SERVICE_FEE_KES)} />
          <Row title="Total" value={kes(total)} last />
        </Section>
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.lg, paddingBottom: space.xl, backgroundColor: color.bg, borderTopWidth: 0.5, borderTopColor: color.separator }}>
        <Button title={`Pay ${kes(total)} with M-Pesa`} onPress={askToConfirm} />
      </View>

      <Modal visible={modal.kind !== 'none'} transparent animationType="fade" onRequestClose={() => { if (modal.kind !== 'waiting') setModal({ kind: 'none' }); }}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: space.xl }}>
          <View style={{ backgroundColor: color.surface, borderRadius: radius.lg + 4, padding: space.xl }}>
            {modal.kind === 'confirm' && (
              <>
                <Text variant="title2">Confirm payment</Text>
                <Text variant="body" tone="secondary" style={{ marginTop: space.sm }}>
                  We’ll send an M-Pesa request for {kes(total)} to {phoneNorm}. Enter your PIN on your phone to pay.
                </Text>
                <Text variant="subhead" tone="secondary" style={{ marginTop: space.sm }}>Delivering to {address.trim()}, {label}.</Text>
                <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.xl }}>
                  <Button title="Cancel" variant="secondary" onPress={() => setModal({ kind: 'none' })} style={{ flex: 1 }} />
                  <Button title="Pay" onPress={pay} style={{ flex: 1 }} />
                </View>
              </>
            )}
            {modal.kind === 'waiting' && (
              <View style={{ alignItems: 'center' }}>
                <ActivityIndicator color={color.tint} size="large" />
                <Text variant="title2" style={{ marginTop: space.lg, textAlign: 'center' }}>Check your phone</Text>
                <Text variant="body" tone="secondary" style={{ marginTop: space.sm, textAlign: 'center' }}>
                  Enter your M-Pesa PIN for {modal.phone} to finish paying. Don’t close the app.
                </Text>
              </View>
            )}
            {modal.kind === 'success' && (
              <View style={{ alignItems: 'center' }}>
                <Ionicons name="checkmark-circle" size={56} color={color.success} />
                <Text variant="title2" style={{ marginTop: space.md }}>Order placed</Text>
                {modal.orderNumber ? <Text variant="body" tone="secondary" style={{ marginTop: space.xs }}>{modal.orderNumber}</Text> : null}
                <Text variant="subhead" tone="secondary" style={{ marginTop: space.sm, textAlign: 'center' }}>The seller has been told and will bring it to you.</Text>
                <Button title="Done" onPress={() => { setModal({ kind: 'none' }); router.replace('/buy'); }} style={{ alignSelf: 'stretch', marginTop: space.xl }} />
              </View>
            )}
            {modal.kind === 'pending' && (
              <View style={{ alignItems: 'center' }}>
                <Ionicons name="time-outline" size={52} color={color.warning} />
                <Text variant="title2" style={{ marginTop: space.md }}>Still waiting</Text>
                <Text variant="body" tone="secondary" style={{ marginTop: space.sm, textAlign: 'center' }}>
                  We haven’t heard back from M-Pesa yet. If you paid, your order will update on its own. Please don’t pay twice.
                </Text>
                <Button title="OK" variant="secondary" onPress={() => { setModal({ kind: 'none' }); router.replace('/buy'); }} style={{ alignSelf: 'stretch', marginTop: space.xl }} />
              </View>
            )}
            {modal.kind === 'failed' && (
              <View style={{ alignItems: 'center' }}>
                <Ionicons name="close-circle" size={52} color={color.danger} />
                <Text variant="title2" style={{ marginTop: space.md }}>{modal.title}</Text>
                <Text variant="body" tone="secondary" style={{ marginTop: space.sm, textAlign: 'center' }}>{modal.message}</Text>
                <Button title="Close" variant="secondary" onPress={() => setModal({ kind: 'none' })} style={{ alignSelf: 'stretch', marginTop: space.xl }} />
              </View>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
