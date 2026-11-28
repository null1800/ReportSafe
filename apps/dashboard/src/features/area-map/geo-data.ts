import type { GeoHierarchy } from './geo-types';

export const GEO_URL: string = import.meta.env.VITE_GEO_URL ?? '/geo/lusaka-province.json';

export class GeoDataError extends Error {}

/** Loads the prebuilt boundary hierarchy. Run `npm run build:geo` to create the file. */
export async function loadGeoHierarchy(signal?: AbortSignal): Promise<GeoHierarchy> {
  const res = await fetch(GEO_URL, { signal });
  if (!res.ok) throw new GeoDataError(`Boundary data not found at ${GEO_URL} (HTTP ${res.status})`);
  const data = (await res.json()) as Partial<GeoHierarchy>;
  if (!Array.isArray(data.nodes) || data.boundaries?.type !== 'FeatureCollection') {
    throw new GeoDataError(`Boundary file at ${GEO_URL} is not a valid hierarchy`);
  }
  return data as GeoHierarchy;
}
