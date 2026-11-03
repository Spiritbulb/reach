import { ReachAPI } from '@/lib/reach';
import { useVendorProfile } from '@/lib/useVendorProfile';
import { Banner, Button, color, ErrorState, Field, haptic, ListSkeleton, Row, Section, space } from '@/ui';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Switch } from 'react-native';

// Create the product, then open the editor to add photos (it owns the photo upload flow).
export default function NewProduct() {
  const router = useRouter();
  const { profile, error: loadError, retry } = useVendorProfile();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [trackInventory, setTrackInventory] = useState(true);
  const [quantity, setQuantity] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const priceNum = Number(price);
  const qtyNum = Number(quantity || '0');
  const priceOk = price.trim() !== '' && Number.isFinite(priceNum) && priceNum > 0;
  const qtyOk = !trackInventory || (Number.isInteger(qtyNum) && qtyNum >= 0);
  const canSave = name.trim().length >= 2 && priceOk && qtyOk && !saving;

  async function save() {
    if (!profile?.storeSlug || !canSave) return;
    setSaving(true);
    setError(null);
    try {
      const product = await ReachAPI.store.createProduct(profile.storeSlug, {
        name: name.trim(),
        price: Math.round(priceNum),
        description: description.trim() || null,
        track_inventory: trackInventory,
        inventory_quantity: trackInventory ? qtyNum : null,
      });
      haptic.success();
      router.replace({ pathname: '/deliver/products/[id]', params: { id: product.id } });
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not add the product. Try again.');
    } finally {
      setSaving(false);
    }
  }

  if (loadError) return <ErrorState message={loadError} onRetry={retry} />;
  if (!profile) return <ListSkeleton rows={4} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Field label="Name" value={name} onChangeText={setName} autoCapitalize="sentences" maxLength={120} />
        <Field
          label="Price (KES)"
          value={price}
          onChangeText={(v) => setPrice(v.replace(/[^0-9.]/g, ''))}
          keyboardType="decimal-pad"
          hint="What you receive. Shoppers on Reach see a small markup on top."
          error={price && !priceOk ? 'Enter a price above 0.' : null}
        />
        <Field label="Description (optional)" value={description} onChangeText={setDescription} multiline style={{ minHeight: 96, textAlignVertical: 'top' }} />
        <Section>
          <Row title="Track stock" right={<Switch value={trackInventory} onValueChange={setTrackInventory} />} last />
        </Section>
        {trackInventory ? (
          <Field
            label="In stock"
            value={quantity}
            onChangeText={(v) => setQuantity(v.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            placeholder="0"
          />
        ) : null}
        {error ? <Banner tone="danger" icon="alert-circle" title="Couldn’t add the product" body={error} /> : null}
        <Button title="Add product" onPress={save} loading={saving} disabled={!canSave} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
