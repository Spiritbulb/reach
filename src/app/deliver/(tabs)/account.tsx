import { isOffline, OfflineError } from '@/lib/api';
import { markAllStale } from '@/lib/offline/cache-policy';
import { ReachAPI, ReachProfile } from '@/lib/reach';
import { fetchMe } from '@/lib/role';
import { Row, Section, space, useColors } from '@/ui';
import { confirmSignOut, SUPPORT_URL } from '@/ui/AccountButton';
import { ProductImage } from '@/ui/ProductImage';
import { ThemeSection } from '@/ui/ThemeSection';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, ScrollView, Switch, View } from 'react-native';

export default function AccountTab() {
  const color = useColors();
  const router = useRouter();
  const [profile, setProfile] = useState<ReachProfile | null>(null);
  const [failed, setFailed] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [optOut, setOptOut] = useState(false);

  const load = useCallback(() => {
    let active = true;
    setFailed(false);
    ReachAPI.getProfile()
      .then((p) => {
        if (!active) return;
        setProfile(p);
        setOptOut(p.marketingOptOut);
      })
      .catch(() => active && setFailed(true));
    fetchMe()
      .then((m) => active && setIsAdmin(m.isAdmin))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  useFocusEffect(load);

  async function toggleNews(on: boolean) {
    const next = !on; // the switch shows "on" when not opted out
    setOptOut(next);
    try {
      await ReachAPI.updateProfile({ marketingOptOut: next });
      markAllStale();
    } catch (e) {
      setOptOut(!next);
      Alert.alert(isOffline(e) ? 'No connection' : 'Couldn’t save', isOffline(e) ? new OfflineError().message : e instanceof Error ? e.message : 'Try again.');
    }
  }

  const title = profile?.name || profile?.email || 'Your profile';
  return (
    <ScrollView style={{ flex: 1, backgroundColor: color.bg }} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}>
      <Section>
        {profile ? (
          <Row
            title={title}
            subtitle={`${profile.email} · Spiritbulb account`}
            left={<ProductImage uri={profile.avatarUrl} name={title} size={48} style={{ borderRadius: 24 }} />}
            chevron
            last
            onPress={() => router.push('/deliver/profile')}
          />
        ) : failed ? (
          <Row title="Couldn’t load your profile" subtitle="Tap to try again." last onPress={load} />
        ) : (
          <View style={{ height: 72 }} />
        )}
      </Section>

      <Section title="Notifications">
        <Row title="New orders and payouts" subtitle="Always on. Change sound or silence them in phone settings." chevron onPress={() => Linking.openSettings().catch(() => {})} />
        <Row title="News and offers" last right={<Switch value={profile ? !optOut : false} disabled={!profile} onValueChange={toggleNews} trackColor={{ true: color.tint }} accessibilityLabel="News and offers" />} />
      </Section>

      <ThemeSection />

      <Section>
        <Row title="Contact support" onPress={() => Linking.openURL(SUPPORT_URL).catch(() => {})} last={!isAdmin} />
        {isAdmin ? <Row title="Switch view" last onPress={() => router.replace('/role-picker?switch=1')} /> : null}
      </Section>

      <Section>
        <Row title="Sign out" destructive last onPress={() => confirmSignOut(router)} />
      </Section>
    </ScrollView>
  );
}
