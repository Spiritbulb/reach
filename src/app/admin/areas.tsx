import { Area, ReachAPI } from '@/lib/reach';
import { Button, color, EmptyState, ErrorState, Field, haptic, ListSkeleton, Pill, Row, Section, space, Text } from '@/ui';
import { FormSheet } from '@/ui/FormSheet';
import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, RefreshControl, ScrollView, Switch } from 'react-native';

type Draft = { parent: Area | null; name: string; lat: string; lng: string };

export default function AdminAreas() {
  const [areas, setAreas] = useState<Area[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);

  const load = useCallback(async () => {
    try {
      setAreas(await ReachAPI.adminAreas());
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load areas');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const groups = useMemo(
    () => (areas ?? []).filter((a) => !a.parent_id).map((town) => ({ town, children: (areas ?? []).filter((a) => a.parent_id === town.id) })),
    [areas],
  );

  async function fillFromHere() {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return Alert.alert('Location is off', 'Turn it on for Reach in Settings, or type the coordinates.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setDraft((d) => d && { ...d, lat: pos.coords.latitude.toFixed(5), lng: pos.coords.longitude.toFixed(5) });
    } catch {
      Alert.alert('Couldn’t get your location', 'Type the coordinates instead.');
    } finally {
      setLocating(false);
    }
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    try {
      const lat = draft.lat.trim() === '' ? null : Number(draft.lat);
      const lng = draft.lng.trim() === '' ? null : Number(draft.lng);
      await ReachAPI.adminAddArea({ name: draft.name, parentId: draft.parent?.id ?? null, lat, lng });
      haptic.success();
      setDraft(null);
      await load();
    } catch (e: any) {
      haptic.error();
      Alert.alert('Couldn’t add it', e?.message ?? 'Try again.');
    } finally {
      setSaving(false);
    }
  }

  async function setActive(a: Area, active: boolean) {
    setAreas((cur) => (cur ?? []).map((x) => (x.id === a.id ? { ...x, active } : x))); // optimistic
    try {
      await ReachAPI.adminUpdateArea(a.id, { active });
    } catch (e: any) {
      Alert.alert('Couldn’t change it', e?.message ?? 'Try again.');
      await load();
    }
  }

  const toggle = (a: Area) => <Switch value={a.active !== false} onValueChange={(v) => { haptic.select(); setActive(a, v); }} trackColor={{ true: color.tint }} />;

  return (
    <ScrollView
      style={{ backgroundColor: color.bg }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} tintColor={color.tint} />}
    >
      {error && !areas ? <ErrorState message={error} onRetry={load} /> : null}
      {!areas && !error ? <ListSkeleton rows={4} /> : null}
      {areas && !groups.length ? <EmptyState icon="map-outline" title="No areas yet" body="Add a town first, then the areas inside it." /> : null}

      {groups.map(({ town, children }) => (
        <Section key={town.id} title={town.name} footer={town.lat == null ? 'No map point, so “use my location” won’t suggest this town.' : undefined}>
          <Row title={`${town.name} (whole town)`} right={toggle(town)} last={!children.length} />
          {children.map((c, i) => (
            <Row key={c.id} title={c.name} subtitle={c.lat == null ? 'No map point' : undefined} right={<>{c.active === false ? <Pill label="Off" /> : null}{toggle(c)}</>} last={i === children.length - 1} />
          ))}
          <Row title="Add an area in this town" left={null} chevron last onPress={() => setDraft({ parent: town, name: '', lat: '', lng: '' })} />
        </Section>
      ))}

      <Button title="Add a town" variant="secondary" icon="add" onPress={() => setDraft({ parent: null, name: '', lat: '', lng: '' })} />

      <FormSheet visible={!!draft} title={draft?.parent ? `New area in ${draft.parent.name}` : 'New town'} onClose={() => setDraft(null)}>
        {draft && (
          <>
            <Field label="Name" value={draft.name} onChangeText={(v) => setDraft({ ...draft, name: v })} autoCapitalize="words" placeholder={draft.parent ? 'e.g. Westlands' : 'e.g. Kisii'} />
            <Text variant="footnote" tone="secondary" style={{ marginBottom: space.sm }}>
              A map point lets shoppers tap “use my location” and be placed here. Standing in the area? Use your current location.
            </Text>
            <Button title="Use my current location" icon="locate" variant="secondary" loading={locating} onPress={fillFromHere} style={{ marginBottom: space.lg }} />
            <Field label="Latitude" value={draft.lat} onChangeText={(v) => setDraft({ ...draft, lat: v })} keyboardType="numbers-and-punctuation" placeholder="-1.2676" />
            <Field label="Longitude" value={draft.lng} onChangeText={(v) => setDraft({ ...draft, lng: v })} keyboardType="numbers-and-punctuation" placeholder="36.8108" />
            <Button title="Add" onPress={save} loading={saving} disabled={draft.name.trim().length < 2 || (draft.lat.trim() === '') !== (draft.lng.trim() === '')} />
          </>
        )}
      </FormSheet>
    </ScrollView>
  );
}
