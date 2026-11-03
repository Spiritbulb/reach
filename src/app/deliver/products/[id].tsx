import { prepareProductPhoto } from '@/lib/image';
import { ReachAPI, VendorProduct } from '@/lib/reach';
import { uploadProductPhoto } from '@/lib/upload';
import { Banner, Button, color, ErrorState, Field, haptic, ListSkeleton, radius, Row, Section, space, Text } from '@/ui';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Switch, View } from 'react-native';

const MAX_PHOTOS = 6;

export default function EditProduct() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [product, setProduct] = useState<VendorProduct | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [price, setPrice] = useState('');
  const [trackInventory, setTrackInventory] = useState(true);
  const [quantity, setQuantity] = useState('0');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Owners can delete products; key-joined staff only edit them.
  const [ownerSlug, setOwnerSlug] = useState<string | null>(null);

  useEffect(() => {
    ReachAPI.vendorStores()
      .then((list) => setOwnerSlug(list.find((s) => s.current)?.slug ?? null))
      .catch(() => {});
  }, []);

  function confirmDelete() {
    if (!ownerSlug || !product) return;
    Alert.alert(`Delete ${product.name}?`, 'It disappears from Reach and your storefront. Past orders keep it.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await ReachAPI.store.deleteProduct(ownerSlug, product.id);
            haptic.success();
            router.back();
          } catch (e) {
            haptic.error();
            Alert.alert('Couldn’t delete', e instanceof Error ? e.message : 'Try again.');
          }
        },
      },
    ]);
  }

  useEffect(() => {
    (async () => {
      try {
        const list = await ReachAPI.getProductsForVendor();
        const found = list.find((p) => p.id === id);
        if (!found) {
          setLoadError('This product isn’t part of your store.');
          return;
        }
        setProduct(found);
        setPrice(String(found.price));
        setTrackInventory(found.trackInventory);
        setQuantity(String(found.inventoryQuantity));
        setDescription(found.description ?? '');
        setImages(found.images);
      } catch (e: any) {
        setLoadError(e?.message ?? 'Could not load this product');
      }
    })();
  }, [id]);

  async function addPhoto(source: 'camera' | 'library') {
    if (!product) return;
    setError(null);
    const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(source === 'camera' ? 'Camera is off' : 'Photos are off', 'Turn it on for Reach in Settings to add pictures.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9, allowsEditing: true, aspect: [1, 1] };
    const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
    if (result.canceled || !result.assets?.[0]) return;

    setUploading(true);
    try {
      const prepared = await prepareProductPhoto(result.assets[0].uri);
      const url = await uploadProductPhoto({ productId: product.id, localUri: prepared.uri, mimeType: prepared.mimeType });
      setImages((cur) => [...cur, url]);
      haptic.success();
    } catch (e: any) {
      haptic.error();
      setError(e?.message ?? 'The photo didn’t upload. Try again.');
    } finally {
      setUploading(false);
    }
  }

  function photoMenu() {
    if (images.length >= MAX_PHOTOS) {
      Alert.alert('That’s plenty', `A product can have up to ${MAX_PHOTOS} photos. Remove one to add another.`);
      return;
    }
    Alert.alert('Add a photo', undefined, [
      { text: 'Take photo', onPress: () => addPhoto('camera') },
      { text: 'Choose from library', onPress: () => addPhoto('library') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  async function save() {
    if (!product) return;
    const parsedPrice = Number(price);
    const parsedQty = Number(quantity);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) return setError('Enter a valid price.');
    if (trackInventory && (!Number.isInteger(parsedQty) || parsedQty < 0)) return setError('Enter the stock as a whole number.');
    setError(null);
    setSaving(true);
    try {
      await ReachAPI.updateVendorProduct(undefined, product.id, {
        price: parsedPrice,
        description,
        trackInventory,
        inventoryQuantity: trackInventory ? parsedQty : 0,
        images,
      });
      haptic.success();
      router.back();
    } catch (e: any) {
      haptic.error();
      setError(e?.message ?? 'Could not save changes');
    } finally {
      setSaving(false);
    }
  }

  if (loadError) return <ErrorState message={loadError} />;
  if (!product) return <ListSkeleton rows={4} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 140 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Text variant="title1">{product.name}</Text>
        {!product.isActive ? <Banner tone="warning" icon="eye-off" title="Hidden from shoppers" body="Turn it back on from your store dashboard." /> : <View style={{ height: space.lg }} />}

        <Text variant="footnote" tone="secondary" style={{ marginBottom: space.sm, marginLeft: space.xs }}>PHOTOS</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: space.xl }} contentContainerStyle={{ gap: space.md }}>
          {images.map((uri, i) => (
            <View key={uri} style={{ width: 104, height: 104 }}>
              <Image source={{ uri }} style={{ width: 104, height: 104, borderRadius: radius.md, backgroundColor: color.surfaceRaised }} contentFit="cover" accessibilityLabel={`Photo ${i + 1}`} />
              {i === 0 ? (
                <View style={{ position: 'absolute', left: 6, bottom: 6, backgroundColor: 'rgba(0,0,0,0.65)', borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text variant="caption">Cover</Text>
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove photo ${i + 1}`}
                hitSlop={8}
                onPress={() => {
                  haptic.select();
                  setImages((cur) => cur.filter((u) => u !== uri));
                }}
                style={{ position: 'absolute', top: -6, right: -6 }}
              >
                <Ionicons name="close-circle" size={26} color={color.label} style={{ backgroundColor: color.bg, borderRadius: 13 }} />
              </Pressable>
            </View>
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add a photo"
            onPress={photoMenu}
            disabled={uploading}
            style={{ width: 104, height: 104, borderRadius: radius.md, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.separator, borderStyle: 'dashed' }}
          >
            {uploading ? <ActivityIndicator color={color.tint} /> : (
              <>
                <Ionicons name="camera" size={26} color={color.tint} />
                <Text variant="caption" tone="secondary" style={{ marginTop: 4 }}>Add photo</Text>
              </>
            )}
          </Pressable>
        </ScrollView>

        <Field label="Price (KES)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" hint="This is what you receive for each one. Reach adds its fee on top for shoppers." />

        <Section>
          <Row
            title="Track stock"
            subtitle="Stop selling when it runs out"
            last={!trackInventory}
            right={<Switch value={trackInventory} onValueChange={(v) => { haptic.select(); setTrackInventory(v); }} trackColor={{ true: color.tint }} />}
          />
          {trackInventory ? (
            <View style={{ padding: space.lg, paddingBottom: 0 }}>
              <Field label="In stock" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />
            </View>
          ) : null}
        </Section>

        <Field label="Description" value={description} onChangeText={setDescription} multiline numberOfLines={4} textAlignVertical="top" style={{ minHeight: 110, paddingTop: space.md }} />

        {error ? <Text variant="footnote" tone="danger" style={{ marginBottom: space.md }}>{error}</Text> : null}

        {ownerSlug ? <Button title="Delete product" variant="destructive" onPress={confirmDelete} style={{ marginTop: space.xl }} /> : null}
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.lg, paddingBottom: space.xl, backgroundColor: color.bg, borderTopWidth: 0.5, borderTopColor: color.separator }}>
        <Button title="Save changes" onPress={save} loading={saving} disabled={uploading} />
      </View>
    </KeyboardAvoidingView>
  );
}
