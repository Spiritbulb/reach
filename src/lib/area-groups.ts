export type AreaLike = { id: string; name: string; parent_id: string | null };

/**
 * Group areas by town for the area pickers, filtered by a search query. Towns keep input order.
 * A town stays when its name or any child's name matches; when only children match, only those
 * children are listed. `exclude` drops that id everywhere, but an excluded town still shows its
 * children.
 */
export function groupAreas<T extends AreaLike>(areas: T[], query: string, exclude?: string | null): { town: T; children: T[] }[] {
  const needle = query.trim().toLowerCase();
  const hit = (a: AreaLike) => a.name.toLowerCase().includes(needle);
  const out: { town: T; children: T[] }[] = [];
  for (const town of areas) {
    if (town.parent_id) continue;
    const kids = areas.filter((a) => a.parent_id === town.id && a.id !== exclude);
    const townHit = !needle || hit(town);
    const children = townHit ? kids : kids.filter(hit);
    if (!townHit && !children.length) continue;
    if (town.id === exclude && !children.length) continue;
    out.push({ town, children });
  }
  return out;
}
