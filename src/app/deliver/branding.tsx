import { prepareProductPhoto } from '@/lib/image';
import { ReachAPI } from '@/lib/reach';
import { uploadStoreLogo } from '@/lib/upload';
import { useVendorProfile } from '@/lib/useVendorProfile';
import { Banner, Button, color, ErrorState, Field, haptic, ListSkeleton, space, Text } from '@/ui';
import { ProductImage } from '@/ui/ProductImage';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native';

// What shoppers see at the top of the store page, in Reach and on the web storefront.
export default function Branding() {
  const router = useRouter();
  const { profile, error: profileError, retry } = useVendorProfile();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [logo, setLogo] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const slug = profile?.storeSlug ?? null;

  useEffect(() => {
    if (!slug) return;
    let active = true;
    ReachAPI.store
      .branding(slug)
      .then((b) => {
        if (!active) return;
        setName(b.name);
        setDescription(b.description ?? '');
        setLogo(b.logo_url);
        setLoaded(true);
      })
      .catch((e) => active && setError(e instanceof Error ? e.message : 'Could not load branding'));
    return () => {
      active = false;
    };
  }, [slug]);

  async function pickLogo() {
    if (!profile?.storeId) return;
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Photos are off', 'Turn it on for Reach in Settings to add a logo.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, allowsEditing: true, aspect: [1, 1] });
    if (result.canceled || !result.assets?.[0]) return;
    setUploading(true);
    setError(null);
    try {
      const prepared = await prepareProductPhoto(result.assets[0].uri);
      setLogo(await uploadStoreLogo({ storeId: profile.storeId, localUri: prepared.uri, mimeType: prepared.mimeType }));
      haptic.success();
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'The logo didn’t upload. Try again.');
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    if (!slug || name.trim().length < 2) return;
    setSaving(true);
    setError(null);
    try {
      await ReachAPI.store.updateBranding(slug, { name: name.trim(), description: description.trim() || null, logo_url: logo });
      haptic.success();
      router.back();
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  }

  if (profileError) return <ErrorState message={profileError} onRetry={retry} />;
  if (!loaded) return error ? <ErrorState message={error} onRetry={retry} /> : <ListSkeleton rows={3} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Pressable accessibilityRole="button" accessibilityLabel="Change logo" onPress={pickLogo} disabled={uploading} style={{ alignSelf: 'center', alignItems: 'center', marginBottom: space.xl }}>
          <View>
            <ProductImage uri={logo} name={name || 'Store'} size={96} />
            {uploading ? (
              <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.4)' }}>
                <ActivityIndicator color="#fff" />
              </View>
            ) : null}
          </View>
          <Text variant="subhead" tone="tint" style={{ marginTop: space.sm }}>
            {logo ? 'Change logo' : 'Add logo'}
          </Text>
        </Pressable>
        <Field label="Store name" value={name} onChangeText={setName} maxLength={60} error={name && name.trim().length < 2 ? 'Too short.' : null} />
        <Field
          label="About your store"
          value={description}
          onChangeText={setDescription}
          multiline
          maxLength={500}
          style={{ minHeight: 96, textAlignVertical: 'top' }}
          hint="Shown on your store page."
        />
        {error ? <Banner tone="danger" icon="alert-circle" title="Something went wrong" body={error} /> : null}
        <Button title="Save" onPress={save} loading={saving} disabled={uploading || name.trim().length < 2} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
