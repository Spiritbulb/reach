import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { areaLabel, nearestArea } from './areaMath';
import { Area, ReachAPI } from './reach';

const KEY = 'reach_area';

type AreaContextValue = {
  areas: Area[];
  loading: boolean;
  error: string | null;
  /** The area the buyer is shopping from; null until they choose. */
  selected: Area | null;
  label: string;
  choose: (id: string) => Promise<void>;
  reload: () => Promise<void>;
  /** Asks for location once and returns the nearest area, or a reason it could not. */
  suggestFromLocation: () => Promise<{ area: Area | null; reason?: 'denied' | 'far' | 'unavailable' }>;
};

const Ctx = createContext<AreaContextValue | null>(null);

export function AreaProvider({ children }: { children: React.ReactNode }) {
  const [areas, setAreas] = useState<Area[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, saved] = await Promise.all([ReachAPI.getAreas(), SecureStore.getItemAsync(KEY)]);
      setAreas(list);
      // Forget a saved area that no longer exists (an admin switched it off).
      setSelectedId(saved && list.some((a) => a.id === saved) ? saved : null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load areas');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const choose = useCallback(async (id: string) => {
    setSelectedId(id);
    await SecureStore.setItemAsync(KEY, id).catch(() => {});
  }, []);

  const suggestFromLocation = useCallback(async () => {
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return { area: null, reason: 'denied' as const };
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const area = nearestArea(areas, pos.coords.latitude, pos.coords.longitude);
      return area ? { area } : { area: null, reason: 'far' as const };
    } catch {
      return { area: null, reason: 'unavailable' as const };
    }
  }, [areas]);

  const value = useMemo<AreaContextValue>(() => {
    const selected = areas.find((a) => a.id === selectedId) ?? null;
    return { areas, loading, error, selected, label: areaLabel(areas, selectedId), choose, reload, suggestFromLocation };
  }, [areas, selectedId, loading, error, choose, reload, suggestFromLocation]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useArea() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useArea() must be used inside <AreaProvider> (see app/buy/_layout.tsx).');
  return ctx;
}
