import { isOffline, OfflineError } from '@/lib/api';
import { prepareProductPhoto } from '@/lib/image';
import { markAllStale } from '@/lib/offline/cache-policy';
import { ReachAPI } from '@/lib/reach';
import { uploadProfilePhoto } from '@/lib/upload';
import { Banner, Button, ErrorState, Field, ListSkeleton, space, Text, useColors } from '@/ui';
import { ProductImage } from '@/ui/ProductImage';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native';

function message(e: unknown, fallback: string): string {
  if (isOffline(e)) return new OfflineError().message;
  return e instanceof Error && e.message ? e.message : fallback;
}

export default function EditProfile() {
  const color = useColors();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [avatar, setAvatar] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    ReachAPI.getProfile()
      .then((p) => {
        setName(p.name ?? '');
        setEmail(p.email);
        setAvatar(p.avatarUrl);
        setLoaded(true);
      })
      .catch((e) => setLoadError(message(e, 'Could not load your profile')));
  }, []);
  useEffect(load, [load]);

  async function pickPhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Photos are off', 'Turn it on for Reach in Settings to add a photo.', [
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
      // The server saves the URL to the profile; show it now and make the next read refetch.
      setAvatar(await uploadProfilePhoto({ localUri: prepared.uri, mimeType: prepared.mimeType }));
      markAllStale();
    } catch (e) {
      setError(message(e, 'The photo didn’t upload. Try again.'));
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    if (name.trim().length < 2) return;
    setSaving(true);
    setError(null);
    try {
      await ReachAPI.updateProfile({ name: name.trim() });
      markAllStale();
      router.back();
    } catch (e) {
      setError(message(e, 'Could not save. Try again.'));
    } finally {
      setSaving(false);
    }
  }

  if (loadError) return <ErrorState message={loadError} onRetry={() => {
    setLoadError(null);
    load();
  }} />;
  if (!loaded) return <ListSkeleton rows={3} />;

  const shown = name || email || 'You';
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Pressable accessibilityRole="button" accessibilityLabel="Change photo" onPress={pickPhoto} disabled={uploading} style={{ alignSelf: 'center', alignItems: 'center', marginBottom: space.xl }}>
          <View>
            <ProductImage uri={avatar} name={shown} size={96} style={{ borderRadius: 48 }} />
            {uploading ? (
              <View style={{ position: 'absolute', inset: 0, borderRadius: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.4)' }}>
                <ActivityIndicator color="#fff" />
              </View>
            ) : null}
          </View>
          <Text variant="subhead" tone="tint" style={{ marginTop: space.sm }}>
            {avatar ? 'Change photo' : 'Add photo'}
          </Text>
        </Pressable>
        <Field label="Name" value={name} onChangeText={setName} maxLength={60} autoComplete="name" error={name && name.trim().length < 2 ? 'Too short.' : null} />
        {error ? <Banner tone="danger" icon="alert-circle" title="Something went wrong" body={error} /> : null}
        <Button title="Save" onPress={save} loading={saving} disabled={uploading || name.trim().length < 2} />
        <Text variant="footnote" tone="secondary" style={{ marginTop: space.lg, textAlign: 'center' }}>
          Your email is your Spiritbulb account. Change it on spiritb.uk.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
