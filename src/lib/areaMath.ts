import type { Area } from './reach';

// Mirrors nearestArea() in @mcloud/merchant (reach-areas.ts) so "use my location" works offline of the
// server. It only suggests; the server decides which stores deliver to the chosen area.
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** The closest area with coordinates within maxKm of a GPS fix, preferring the more specific one on a tie. */
export function nearestArea(areas: Area[], lat: number, lng: number, maxKm = 40): Area | null {
  let best: { area: Area; km: number } | null = null;
  for (const a of areas) {
    if (a.active === false || a.lat == null || a.lng == null) continue;
    const km = haversineKm(lat, lng, a.lat, a.lng);
    if (km > maxKm) continue;
    if (!best || km < best.km || (km === best.km && a.parent_id && !best.area.parent_id)) best = { area: a, km };
  }
  return best?.area ?? null;
}

/** "Westlands, Nairobi" for an area under a town, "Nairobi" for a town. */
export function areaLabel(areas: Area[], id: string | null | undefined): string {
  const a = areas.find((x) => x.id === id);
  if (!a) return '';
  const parent = a.parent_id ? areas.find((x) => x.id === a.parent_id) : null;
  return parent ? `${a.name}, ${parent.name}` : a.name;
}
