import { View } from 'react-native';
import { Row, Section, Segmented } from './index';
import { useTheme, type ThemePref } from './theme';

const OPTIONS: { value: ThemePref; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
];

/** The Preferences section: a System / Dark / Light switch bound to the saved theme choice. */
export function ThemeSection() {
  const { pref, setPref } = useTheme();
  return (
    <Section title="Preferences">
      <Row
        title="Theme"
        last
        right={
          <View style={{ width: 210 }}>
            <Segmented options={OPTIONS} value={pref} onChange={setPref} />
          </View>
        }
      />
    </Section>
  );
}
