import { ReachAPI, StoreKey } from '@/lib/reach';
import { Banner, Button, color, EmptyState, ErrorState, Field, haptic, ListSkeleton, Pill, radius, space, Text } from '@/ui';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

// Staff keys: whoever enters one in the Reach app can run this store's orders. Revoking a key
// ends the access of everyone who joined with it, at once.
export default function StaffKeys() {
  const [data, setData] = useState<{ keys: StoreKey[]; activeKeyCount: number; maxKeys: number } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [label, setLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    ReachAPI.vendorKeys()
      .then((d) => {
        if (!active) return;
        setData(d);
        setLoadError(null);
      })
      .catch((e) => active && setLoadError(e instanceof Error ? e.message : 'Could not load keys'));
    return () => {
      active = false;
    };
  }, [attempt]);

  async function create() {
    if (!label.trim() || creating) return;
    setCreating(true);
    setError(null);
    try {
      setFresh(await ReachAPI.createVendorKey(label.trim()));
      setLabel('');
      haptic.success();
      setAttempt((n) => n + 1);
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not create a key.');
    } finally {
      setCreating(false);
    }
  }

  function revoke(k: StoreKey) {
    Alert.alert(`Revoke “${k.label}”?`, `${k.members.length ? `${k.members.length} ${k.members.length === 1 ? 'person loses' : 'people lose'} access now. ` : ''}This can’t be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Revoke',
        style: 'destructive',
        onPress: async () => {
          try {
            await ReachAPI.revokeVendorKey(k.id);
            haptic.success();
            setAttempt((n) => n + 1);
          } catch (e) {
            haptic.error();
            Alert.alert('Couldn’t revoke the key', e instanceof Error ? e.message : 'Try again.');
          }
        },
      },
    ]);
  }

  if (loadError) return <ErrorState message={loadError} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!data) return <ListSkeleton rows={4} />;
  const atLimit = data.activeKeyCount >= data.maxKeys;
  const active = data.keys.filter((k) => k.active);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
        {fresh ? (
          <View style={{ backgroundColor: color.surface, borderRadius: radius.lg, padding: space.lg, marginBottom: space.lg }}>
            <Text variant="footnote" tone="secondary">NEW KEY · SHOWN ONCE</Text>
            <Text variant="title2" selectable style={{ marginTop: space.xs, fontVariant: ['tabular-nums'], letterSpacing: 1 }}>
              {fresh}
            </Text>
            <Button
              title="Copy"
              icon="copy-outline"
              variant="secondary"
              compact
              style={{ marginTop: space.md }}
              onPress={async () => {
                await Clipboard.setStringAsync(fresh);
                haptic.success();
              }}
            />
          </View>
        ) : null}

        <Field
          label="New key for"
          value={label}
          onChangeText={setLabel}
          placeholder="e.g. Rider – Kevin"
          maxLength={40}
          returnKeyType="done"
          onSubmitEditing={create}
          editable={!atLimit}
          hint={atLimit ? `You have ${data.maxKeys} active keys. Revoke one to add another.` : 'They enter the key under “I have a staff key”.'}
        />
        {error ? <Banner tone="danger" icon="alert-circle" title="Couldn’t create a key" body={error} /> : null}
        <Button title="Create key" onPress={create} loading={creating} disabled={!label.trim() || atLimit} />

        <View style={{ height: space.xl }} />
        {active.length === 0 ? (
          <EmptyState icon="key-outline" title="No active keys" body="Create one for each person who runs orders." />
        ) : (
          active.map((k) => (
            <View key={k.id} style={{ backgroundColor: color.surface, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text variant="headline" style={{ flex: 1 }}>{k.label}</Text>
                <Pill label={`${k.members.length} joined`} />
              </View>
              <Text variant="footnote" tone="secondary" style={{ marginTop: 2, fontVariant: ['tabular-nums'] }}>{k.key}</Text>
              {k.members.map((m, i) => (
                <Text key={i} variant="subhead" style={{ marginTop: space.xs }}>
                  {m.name ?? m.email ?? 'Someone'}
                </Text>
              ))}
              <Button title="Revoke" variant="destructive" compact style={{ marginTop: space.md }} onPress={() => revoke(k)} />
            </View>
          ))
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
