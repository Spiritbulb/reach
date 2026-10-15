import { useArea } from '@/lib/area';
import { Area } from '@/lib/reach';
import { Banner, Button, color, ErrorState, haptic, ListSkeleton, Row, Section, space, Text } from '@/ui';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

/** Where am I shopping from? Stores are shown by what delivers to this area. */
export default function ChooseArea() {
  const router = useRouter();
  const { areas, loading, error, selected, choose, reload, suggestFromLocation } = useArea();
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const groups = useMemo(
    () =>
      areas
        .filter((a) => !a.parent_id)
        .map((town) => ({ town, children: areas.filter((a) => a.parent_id === town.id) })),
    [areas],
  );

  async function pick(a: Area) {
    haptic.success();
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

      {groups.map(({ town, children }) => (
        <Section key={town.id} title={town.name}>
          <Row title={`All of ${town.name}`} selected={selected?.id === town.id} last={!children.length} onPress={() => pick(town)} />
          {children.map((c, i) => (
            <Row key={c.id} title={c.name} selected={selected?.id === c.id} last={i === children.length - 1} onPress={() => pick(c)} />
          ))}
        </Section>
      ))}

      {!groups.length ? (
        <View style={{ alignItems: 'center', padding: space.xl }}>
          <Text variant="headline">No areas yet</Text>
          <Text variant="subhead" tone="secondary" style={{ marginTop: space.xs, textAlign: 'center' }}>Reach is opening up area by area. Check back soon.</Text>
        </View>
      ) : null}
    </ScrollView>
  );
}
