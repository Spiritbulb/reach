import { useEffect, useState } from 'react';
import { ReachAPI, VendorProfile } from './reach';

/** The store this account is the vendor of (slug and id for the merchant routes). */
export function useVendorProfile() {
  const [profile, setProfile] = useState<VendorProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    ReachAPI.getVendorProfile()
      .then((p) => {
        if (!active) return;
        if (p?.storeSlug) setProfile(p);
        else setError('This store can’t be managed from the app.');
      })
      .catch((e) => active && setError(e instanceof Error ? e.message : 'Could not load your store'));
    return () => {
      active = false;
    };
  }, [attempt]);
  return { profile, error, retry: () => setAttempt((n) => n + 1) };
}
