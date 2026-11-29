import { ReachAPI } from '@/lib/reach';
import { fetchMe } from '@/lib/role';
import { color, Row, Section, space, Text } from '@/ui';
import { confirmSignOut } from '@/ui/AccountButton';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView } from 'react-native';

// Placeholder: the full Account tab (profile, notifications, preferences) comes next.
export default function AccountTab() {
  const router = useRouter();
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // The Reach profile name, else the sign-in name (the profile route may not be live yet).
    ReachAPI.getProfile()
      .then((p) => p.name)
      .catch(() => null)
      .then((n) => n ?? fetchMe().then((m) => m.name).catch(() => null))
      .then((n) => active && setName(n));
    return () => {
      active = false;
    };
  }, []);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}>
      {name ? (
        <Text variant="title2" style={{ marginBottom: space.lg }}>
          {name}
        </Text>
      ) : null}
      <Section>
        <Row title="Sign out" destructive last onPress={() => confirmSignOut(router)} />
      </Section>
    </ScrollView>
  );
}
