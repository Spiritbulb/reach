import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Image,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CourierSession, ReachAPI, VendorProduct } from '../../../lib/reach';
import { uploadProductImage } from '../../../lib/upload';
import { colors } from '../../_theme';

const SESSION_KEY = 'reach_courier_session';

export default function EditProduct() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [session, setSession] = useState<CourierSession | null>(null);
  const [product, setProduct] = useState<VendorProduct | null>(null);
  const [loading, setLoading] = useState(true);

  const [price, setPrice] = useState('');
  const [trackInventory, setTrackInventory] = useState(true);
const [inventoryQuantity, setInventoryQuantity] = useState('0');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const raw = await SecureStore.getItemAsync(SESSION_KEY);
      if (!raw) {
        router.replace('/deliver');
        return;
      }
      const s: CourierSession = JSON.parse(raw);
      setSession(s);
      try {
        const list = await ReachAPI.getProductsForVendor(s.vendorId);
        const found = list.find((p) => p.id === id);
        if (!found) {
          setError("This product isn't linked to your store.");
          return;
        }
        setProduct(found);
        setPrice(String(found.price));
        setTrackInventory(found.trackInventory);
setInventoryQuantity(String(found.inventoryQuantity));
        setDescription(found.description ?? '');
        setImages(found.images);
      } catch (e: any) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  async function pickImage() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError('Photo library access is needed to change the picture.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
  mediaTypes: ['images'],
  quality: 0.8,
  allowsEditing: true,
  aspect: [1, 1],
});
    if (result.canceled || !session || !product) return;

    const asset = result.assets[0];
    setUploading(true);
    setError(null);
    try {
      const fileName = asset.fileName ?? `photo-${Date.now()}.jpg`;
      const url = await uploadProductImage({
        vendorId: session.vendorId,
        productId: product.id,
        localUri: asset.uri,
        fileName,
        mimeType: asset.mimeType,
      });
      setImages([url]); // one photo is enough for a light edit; append instead if you want a gallery
    } catch (e: any) {
      setError(e.message ?? 'Photo upload failed');
    } finally {
      setUploading(false);
    }
  }

  async function save() {
  if (!session || !product) return;
  const parsedPrice = Number(price);
  const parsedQty = Number(inventoryQuantity);
  if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
    setError('Enter a valid price.');
    return;
  }
  if (trackInventory && (!Number.isFinite(parsedQty) || parsedQty < 0)) {
    setError('Enter a valid stock count.');
    return;
  }
  setError(null);
  setSaving(true);
  try {
    await ReachAPI.updateVendorProduct(session.vendorId, product.id, {
      price: parsedPrice,
      description,
      trackInventory,
      inventoryQuantity: trackInventory ? parsedQty : 0,
      images,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  } catch (e: any) {
    setError(e.message ?? 'Could not save changes');
  } finally {
    setSaving(false);
  }
}
  if (loading) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <ActivityIndicator style={{ marginTop: 60 }} color={colors.tint} />
      </SafeAreaView>
    );
  }

  if (!product) {
    return (
      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text style={styles.back}>‹ Back</Text>
          </Pressable>
        </View>
        <Text style={styles.empty}>{error ?? "Couldn't load this product."}</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} hitSlop={8}>
            <Text style={styles.back}>‹ Back</Text>
          </Pressable>
          <Text style={styles.brand} numberOfLines={1}>{product.name}</Text>
          <View style={{ width: 44 }} />
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          <Pressable onPress={pickImage} style={styles.photoWrap} disabled={uploading}>
            {images[0] ? (
              <Image source={{ uri: images[0] }} style={styles.photo} resizeMode="cover" />
            ) : (
              <View style={styles.photoPlaceholder}>
                <Text style={styles.photoPlaceholderText}>Add a photo</Text>
              </View>
            )}
            {uploading && (
              <View style={styles.photoOverlay}>
                <ActivityIndicator color="#fff" />
              </View>
            )}
            <View style={styles.photoBadge}>
              <Text style={styles.photoBadgeText}>{images[0] ? 'Change photo' : 'Add photo'}</Text>
            </View>
          </Pressable>

          <Text style={styles.sectionHeader}>PRICE (KES)</Text>
          <View style={styles.inputCard}>
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={price}
              onChangeText={setPrice}
              placeholder="0"
              placeholderTextColor={colors.tertiaryLabel}
            />
          </View>

          <View style={styles.toggleRow}>
  <Text style={styles.toggleLabel}>Track stock for this item</Text>
  <Switch
    value={trackInventory}
    onValueChange={setTrackInventory}
    trackColor={{ false: colors.tertiaryLabel, true: colors.tint }}
    thumbColor="#fff"
  />
</View>

{trackInventory && (
  <>
    <Text style={styles.sectionHeader}>STOCK ON HAND</Text>
    <View style={styles.inputCard}>
      <TextInput
        style={styles.input}
        keyboardType="numeric"
        value={inventoryQuantity}
        onChangeText={setInventoryQuantity}
        placeholder="0"
        placeholderTextColor={colors.tertiaryLabel}
      />
    </View>
  </>
)}

          <Text style={styles.sectionHeader}>DESCRIPTION</Text>
          <View style={styles.inputCard}>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={description}
              onChangeText={setDescription}
              placeholder="What should buyers know about this item?"
              placeholderTextColor={colors.tertiaryLabel}
              multiline
              numberOfLines={4}
            />
          </View>

          {error && <Text style={styles.fieldError}>{error}</Text>}

          <Pressable
            style={({ pressed }) => [styles.primaryBtn, (saving || pressed) && { opacity: 0.8 }]}
            onPress={save}
            disabled={saving || uploading}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryBtnText}>{saved ? 'Saved ✓' : 'Save changes'}</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16 },
  back: { color: colors.label, fontSize: 15 },
  brand: { fontSize: 17, fontWeight: '700', color: colors.label, flex: 1, textAlign: 'center', marginHorizontal: 8 },
  empty: { textAlign: 'center', color: colors.secondaryLabel, marginTop: 40, paddingHorizontal: 24 },
  photoWrap: { width: 140, height: 140, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.card, alignSelf: 'center', marginBottom: 24 },
  photo: { width: '100%', height: '100%' },
  photoPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  photoPlaceholderText: { color: colors.secondaryLabel, fontSize: 13 },
  photoOverlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  photoBadge: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.55)', paddingVertical: 6, alignItems: 'center' },
  photoBadgeText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  sectionHeader: { fontSize: 13, fontWeight: '400', color: colors.secondaryLabel, letterSpacing: 0.2, marginLeft: 4, marginBottom: 6, marginTop: 4 },
  inputCard: { backgroundColor: colors.card, borderRadius: 12, overflow: 'hidden', marginBottom: 16 },
  input: { fontSize: 17, color: colors.label, paddingHorizontal: 14, paddingVertical: 12 },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  fieldError: { color: colors.destructive, fontSize: 13, marginBottom: 12, marginLeft: 4 },
  primaryBtn: { backgroundColor: colors.tint, borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  primaryBtnText: { fontSize: 17, fontWeight: '600', color: '#fff' },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.card, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 16 },
toggleLabel: { fontSize: 15, color: colors.label },
});