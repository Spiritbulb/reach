import { useArea } from '@/lib/area';
import { groupAreas } from '@/lib/area-groups';
import { Area } from '@/lib/reach';
import { Banner, Button, ErrorState, Field, ListSkeleton, Row, Section, space, Text, useColors } from '@/ui';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

/** Where am I shopping from? Stores are shown by what delivers to this area. */
export default function ChooseArea() {
  const color = useColors();
  const router = useRouter();
  const { areas, loading, error, selected, choose, reload, suggestFromLocation } = useArea();
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const groups = useMemo(() => groupAreas(areas, q), [areas, q]);
  const searching = q.trim().length > 0;

  async function pick(a: Area) {
    await choose(a.id);
    router.back();
  }

  async function useMyLocation() {
    setNote(null);
    setLocating(true);
    const res = await suggestFromLocation();
    setLocating(false);
    if (res.area) return pick(res.area);
    setNote(
      res.reason === 'denied'
        ? 'Location is off for Reach. Turn it on in Settings, or pick your area below.'
        : res.reason === 'far'
          ? 'We don’t deliver near where you are yet. Pick the closest area below.'
          : 'Couldn’t get your location. Pick your area below.',
    );
  }

  if (error && !areas.length) return <ErrorState message={error} onRetry={reload} />;
  if (loading && !areas.length) return <ListSkeleton rows={4} />;

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }} contentInsetAdjustmentBehavior="automatic">
      <Text variant="body" tone="secondary" style={{ marginBottom: space.lg }}>
        We’ll show the stores that deliver to you.
      </Text>

      <Button title="Use my location" icon="locate" onPress={useMyLocation} loading={locating} variant="secondary" style={{ marginBottom: space.lg }} />
      {note ? <Banner tone="warning" icon="information-circle" title={note} /> : null}

      <Field label="Search areas" value={q} onChangeText={setQ} autoCorrect={false} autoCapitalize="none" returnKeyType="search" />

      {groups.map(({ town, children }) => {
        const holdsSelected = !!selected && (selected.id === town.id || children.some((c) => c.id === selected.id));
        const open = toggled[town.id] ?? (searching || holdsSelected);
        return (
          <View key={town.id}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              accessibilityLabel={town.name}
              onPress={() => setToggled((t) => ({ ...t, [town.id]: !open }))}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.sm, paddingHorizontal: space.xs }}
            >
              <Text variant="footnote" tone="secondary">{town.name.toUpperCase()}</Text>
              <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={color.tertiary} />
            </Pressable>
            {open ? (
              <Section>
                <Row title={`All of ${town.name}`} selected={selected?.id === town.id} last={!children.length} onPress={() => pick(town)} />
                {children.map((c, i) => (
                  <Row key={c.id} title={c.name} selected={selected?.id === c.id} last={i === children.length - 1} onPress={() => pick(c)} />
                ))}
              </Section>
            ) : (
              <View style={{ height: space.md }} />
            )}
          </View>
        );
      })}

      {!groups.length && searching ? (
        <Text variant="subhead" tone="secondary" style={{ textAlign: 'center', padding: space.lg }}>No areas match “{q.trim()}”.</Text>
      ) : null}

      {!groups.length && !searching ? (
        <View style={{ alignItems: 'center', padding: space.xl }}>
          <Text variant="headline">No areas yet</Text>
          <Text variant="subhead" tone="secondary" style={{ marginTop: space.xs, textAlign: 'center' }}>Reach is opening up area by area. Check back soon.</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}
