import { normalizeKenyanPhone } from '@/lib/phone';
import { ManagedStore, ReachAPI } from '@/lib/reach';
import { useAreaList } from '@/lib/useAreaList';
import { AreaPicker } from '@/ui/AreaPicker';
import { Banner, Button, color, ErrorState, Field, haptic, ListSkeleton, Pill, Row, Section, Segmented, space, Text } from '@/ui';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';

// "I'm selling": create a store (new sellers), list a store you already own, or join one with a
// staff key. Creating or listing makes this account the store's vendor with no key; Reach still
// reviews the store before shoppers see it.

type Mode = 'create' | 'list';

const STATUS: Record<string, string> = {
  approved: 'On Reach',
  pending: 'In review',
  rejected: 'Sent back',
  suspended: 'Paused',
  draft: 'Not listed',
};

/** Remember the vendor session the dashboard expects, then open it. */
async function openDashboard(router: ReturnType<typeof useRouter>) {
  const vendor = await ReachAPI.getVendorProfile();
  if (!vendor) throw new Error('Could not open your store. Try again.');
  await SecureStore.setItemAsync('reach_courier_session', JSON.stringify({ vendorId: vendor.id, vendorName: vendor.name, label: vendor.name }));
  await SecureStore.setItemAsync('reach_role', 'rch-vendor');
  router.replace('/deliver/dashboard');
}

export default function SellStart() {
  const router = useRouter();
  const { areas, error: areasError } = useAreaList();
  const [stores, setStores] = useState<ManagedStore[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('create');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [areaId, setAreaId] = useState<string | null>(null);
  const [picked, setPicked] = useState<ManagedStore | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ReachAPI.vendorStores()
      .then((list) => {
        setStores(list);
        if (list.length) setMode('list');
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : 'Could not load your stores'));
  }, []);

  const phoneNorm = phone ? normalizeKenyanPhone(phone) : null;
  const phoneError = phone.length > 3 && !phoneNorm ? 'Enter a valid M-Pesa number, like 0712 345 678.' : null;
  // A store already on Reach has its area; one that never was needs it.
  const needsArea = mode === 'create' || (picked ? picked.approvalStatus === 'draft' : false);
  const canGo =
    !busy &&
    (!phone || !!phoneNorm) &&
    (!needsArea || !!areaId) &&
    (mode === 'create' ? name.trim().length >= 2 : !!picked);

  async function go() {
    if (!canGo) return;
    setBusy(true);
    setError(null);
    try {
      const extra = { ...(areaId && needsArea ? { areaId } : {}), ...(phoneNorm ? { payoutPhone: phoneNorm } : {}) };
      if (mode === 'create') await ReachAPI.createVendorStore({ name: name.trim(), areaId: areaId!, ...(phoneNorm ? { payoutPhone: phoneNorm } : {}) });
      else await ReachAPI.listVendorStore(picked!.slug, extra);
      haptic.success();
      await openDashboard(router);
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (loadError) return <ErrorState message={loadError} onRetry={() => router.replace('/sell/start')} />;
  if (!stores) return <ListSkeleton rows={4} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <Text variant="largeTitle">Sell on Reach</Text>
        <Text variant="body" tone="secondary" style={{ marginTop: space.xs, marginBottom: space.xl }}>
          Reach reviews every store before shoppers see it. You can add products meanwhile.
        </Text>

        {stores.length ? (
          <>
            <Segmented
              value={mode}
              onChange={(m) => {
                setMode(m);
                setError(null);
              }}
              options={[
                { value: 'list', label: 'A store I have' },
                { value: 'create', label: 'New store' },
              ]}
            />
            <View style={{ height: space.lg }} />
          </>
        ) : null}

        {mode === 'list' ? (
          <Section title="Your stores">
            {stores.map((s, i) => (
              <Row
                key={s.id}
                title={s.name}
                subtitle={s.current ? 'Open now in this app' : undefined}
                right={<Pill label={STATUS[s.approvalStatus] ?? s.approvalStatus} tone={s.approvalStatus === 'approved' ? 'success' : 'neutral'} />}
                last={i === stores.length - 1}
                onPress={() => {
                  haptic.select();
                  setPicked(s);
                }}
                left={<Text variant="title2">{picked?.id === s.id ? '●' : '○'}</Text>}
              />
            ))}
          </Section>
        ) : (
          <Field label="Store name" value={name} onChangeText={setName} placeholder="Mama Njeri’s Groceries" autoCapitalize="words" maxLength={60} />
        )}

        {needsArea ? (
          areasError ? (
            <Banner tone="danger" icon="alert-circle" title="Couldn’t load areas" body={areasError} />
          ) : (
            <AreaPicker areas={areas} selected={areaId ? [areaId] : []} onChange={(ids) => setAreaId(ids[0] ?? null)} title="Where do you deliver from?" footer="You can add more areas later." />
          )
        ) : null}

        {mode === 'create' || needsArea ? (
          <Field
            label="M-Pesa number for payouts (optional)"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoComplete="tel"
            error={phoneError}
            hint="Reach sends what you’re owed here after you deliver."
          />
        ) : null}

        {error ? <Banner tone="danger" icon="alert-circle" title="Couldn’t open your store" body={error} /> : null}
        <Button title={mode === 'create' ? 'Create store' : 'Open store'} onPress={go} loading={busy} disabled={!canGo} />

        <Button title="I have a staff key" variant="plain" onPress={() => router.push('/deliver')} style={{ marginTop: space.lg }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
