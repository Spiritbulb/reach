import { normalizeKenyanPhone } from '@/lib/phone';
import { ReachAPI, VendorStoreDetails } from '@/lib/reach';
import { useVendorProfile } from '@/lib/useVendorProfile';
import { AreaPicker } from '@/ui/AreaPicker';
import { Banner, Button, color, ErrorState, Field, haptic, ListSkeleton, space } from '@/ui';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';

const MAX_EXTRA_AREAS = 12; // MAX_VENDOR_AREAS on the server

// Where the store delivers from and to, and the M-Pesa number Reach pays. Moving the home area
// of an approved store sends it back for review (the server decides).
export default function StoreDetails() {
  const router = useRouter();
  const [store, setStore] = useState<VendorStoreDetails | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [areaId, setAreaId] = useState<string | null>(null);
  const [extra, setExtra] = useState<string[]>([]);
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { profile } = useVendorProfile();
  const [listing, setListing] = useState(false);

  async function askToList() {
    if (!profile?.storeSlug || !areaId) return;
    setListing(true);
    setError(null);
    try {
      await ReachAPI.listVendorStore(profile.storeSlug, { areaId, ...(phoneNorm ? { payoutPhone: phoneNorm } : {}) });
      haptic.success();
      setAttempt((n) => n + 1);
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not send your request. Try again.');
    } finally {
      setListing(false);
    }
  }

  useEffect(() => {
    let active = true;
    ReachAPI.getVendorStore()
      .then((s) => {
        if (!active) return;
        setStore(s);
        setAreaId(s.areaId);
        setExtra(s.extraAreaIds);
        setPhone(s.payoutPhone ?? '');
        setLoadError(null);
      })
      .catch((e) => active && setLoadError(e instanceof Error ? e.message : 'Could not load your store'));
    return () => {
      active = false;
    };
  }, [attempt]);

  const phoneNorm = phone ? normalizeKenyanPhone(phone) : null;
  const phoneError = phone.length > 3 && !phoneNorm ? 'Enter a valid M-Pesa number, like 0712 345 678.' : null;
  const tooMany = extra.length > MAX_EXTRA_AREAS;
  const canSave = !!areaId && !tooMany && (!phone || !!phoneNorm) && !saving;
  const movesHome = !!store && store.approvalStatus === 'approved' && !!store.areaId && areaId !== store.areaId;

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      await ReachAPI.updateVendorStore({ areaId: areaId!, extraAreaIds: extra.filter((id) => id !== areaId), payoutPhone: phoneNorm });
      haptic.success();
      router.back();
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not save. Try again.');
    } finally {
      setSaving(false);
    }
  }

  if (loadError) return <ErrorState message={loadError} onRetry={() => setAttempt((n) => n + 1)} />;
  if (!store) return <ListSkeleton rows={5} />;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: color.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        {store.blocked ? (
          <Banner tone="warning" icon="alert-circle" title="Can’t list this store yet" body={store.blocked} />
        ) : !store.listed ? (
          <Banner
            tone="tint"
            icon="storefront"
            title="Not on Reach right now"
            body={areaId ? 'Ask Reach to list your store. Shoppers see it once it’s approved.' : 'Choose your home area below, then ask to be listed.'}
            action={areaId && !listing ? { label: 'Ask to be listed', onPress: askToList } : undefined}
          />
        ) : null}
        <Field
          label="M-Pesa number for payouts"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoComplete="tel"
          error={phoneError}
          hint="Reach sends what you’re owed here after you deliver."
        />
        <AreaPicker areas={store.areas} selected={areaId ? [areaId] : []} onChange={(ids) => setAreaId(ids[0] ?? null)} title="Home area" footer="Where your store is. Shoppers here and nearby see you." />
        {movesHome ? <Banner tone="warning" icon="time" title="This needs a new review" body="Moving your home area sends your store back to Reach for review." /> : null}
        <AreaPicker
          areas={store.areas}
          selected={extra}
          onChange={setExtra}
          multiple
          exclude={areaId}
          title="Also delivers to"
          footer={tooMany ? `Pick at most ${MAX_EXTRA_AREAS}.` : 'Other areas you deliver to.'}
        />
        {error ? <Banner tone="danger" icon="alert-circle" title="Couldn’t save" body={error} /> : null}
        <Button title="Save" onPress={save} loading={saving} disabled={!canSave} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
