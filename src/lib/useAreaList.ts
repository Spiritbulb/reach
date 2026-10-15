import { useEffect, useState } from 'react';
import { Area, ReachAPI } from './reach';

/** The active areas, loaded once for a screen that needs to pick one (no buyer selection state). */
export function useAreaList() {
  const [areas, setAreas] = useState<Area[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    ReachAPI.getAreas().then(setAreas).catch((e) => setError(e?.message ?? 'Could not load areas'));
  }, []);
  return { areas, error };
}
