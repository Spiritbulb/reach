import { Area } from '@/lib/reach';
import { areaLabel } from '@/lib/areaMath';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Field, Row, Section, color } from './index';

/**
 * Pick one area (or several with `multiple`) from the active list, with a filter. Inline, so it
 * sits inside a form's ScrollView.
 */
export function AreaPicker({
  areas,
  selected,
  onChange,
  multiple,
  exclude,
  title,
  footer,
}: {
  areas: Area[];
  selected: string[];
  onChange: (ids: string[]) => void;
  multiple?: boolean;
  exclude?: string | null;
  title?: string;
  footer?: string;
}) {
  const [q, setQ] = useState('');
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return areas
      .filter((a) => a.id !== exclude)
      .map((a) => ({ a, label: areaLabel(areas, a.id) || a.name }))
      .filter((x) => !needle || x.label.toLowerCase().includes(needle))
      .slice(0, 40);
  }, [areas, q, exclude]);

  function toggle(id: string) {
    if (!multiple) return onChange([id]);
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }

  return (
    <>
      {areas.length > 8 ? <Field label="Find an area" value={q} onChangeText={setQ} autoCorrect={false} returnKeyType="search" /> : null}
      <Section title={title} footer={footer}>
        {shown.map(({ a, label }, i) => (
          <Row
            key={a.id}
            title={label}
            last={i === shown.length - 1}
            onPress={() => toggle(a.id)}
            right={selected.includes(a.id) ? <Ionicons name="checkmark" size={20} color={color.tint} /> : undefined}
          />
        ))}
      </Section>
    </>
  );
}
