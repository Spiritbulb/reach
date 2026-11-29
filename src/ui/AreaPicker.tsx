import { groupAreas } from '@/lib/area-groups';
import { areaLabel } from '@/lib/areaMath';
import { Area } from '@/lib/reach';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Field, radius, Row, Section, space, Text, useColors } from './index';
import { FormSheet } from './FormSheet';

/**
 * Pick one area (or several with `multiple`). Shows a field; tapping it opens a searchable sheet
 * with the areas grouped by town.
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
  const color = useColors();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const groups = useMemo(() => groupAreas(areas, q, exclude), [areas, q, exclude]);

  function close() {
    setOpen(false);
    setQ('');
  }

  function toggle(id: string) {
    if (!multiple) {
      onChange([id]);
      return close();
    }
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }

  const check = (id: string) => (selected.includes(id) ? <Ionicons name="checkmark" size={20} color={color.tint} /> : undefined);
  const sheetTitle = title ?? (multiple ? 'Choose areas' : 'Choose an area');

  return (
    <>
      <Section title={title} footer={footer}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={sheetTitle}
          onPress={() => setOpen(true)}
          style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm, padding: space.md, minHeight: 48 }}
        >
          {multiple && selected.length ? (
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {selected.map((id) => (
                <Pressable
                  key={id}
                  onPress={() => onChange(selected.filter((x) => x !== id))}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${areaLabel(areas, id)}`}
                  hitSlop={6}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, backgroundColor: color.surfaceRaised, borderRadius: radius.md, paddingVertical: space.xs, paddingHorizontal: space.sm }}
                >
                  <Text variant="subhead">{areaLabel(areas, id) || id}</Text>
                  <Ionicons name="close" size={14} color={color.secondary} />
                </Pressable>
              ))}
            </View>
          ) : (
            <Text variant="body" tone={!multiple && selected[0] ? 'label' : 'secondary'} style={{ flex: 1 }}>
              {multiple ? 'Add areas' : (selected[0] && areaLabel(areas, selected[0])) || 'Choose an area'}
            </Text>
          )}
          <Ionicons name={multiple ? 'add' : 'chevron-down'} size={18} color={color.tertiary} />
        </Pressable>
      </Section>

      {/* Several areas: each tap applies at once, so there is nothing to cancel. */}
      <FormSheet visible={open} title={sheetTitle} onClose={close} closeLabel={multiple ? 'Done' : 'Cancel'}>
        <Field label="Search areas" value={q} onChangeText={setQ} autoCorrect={false} autoCapitalize="none" returnKeyType="search" />
        {/* The caller's note (e.g. a limit) here too, so it is seen while choosing. */}
        {footer ? (
          <Text variant="footnote" tone="secondary" style={{ marginTop: -space.xs, marginBottom: space.md, marginHorizontal: space.xs }}>{footer}</Text>
        ) : null}
        {groups.map(({ town, children }) => (
          <Section key={town.id} title={town.name}>
            {town.id !== exclude ? (
              <Row title={`All of ${town.name}`} last={!children.length} onPress={() => toggle(town.id)} right={check(town.id)} />
            ) : null}
            {children.map((c, i) => (
              <Row key={c.id} title={c.name} last={i === children.length - 1} onPress={() => toggle(c.id)} right={check(c.id)} />
            ))}
          </Section>
        ))}
        {!groups.length ? (
          <Text variant="subhead" tone="secondary" style={{ textAlign: 'center', padding: space.lg }}>No areas match “{q.trim()}”.</Text>
        ) : null}
        {multiple ? <Button title="Done" onPress={close} /> : null}
      </FormSheet>
    </>
  );
}
