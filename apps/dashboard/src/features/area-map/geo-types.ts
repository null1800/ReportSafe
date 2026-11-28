import type { FeatureCollection, MultiPolygon, Polygon } from 'geojson';

/** Drill-down order: province → district → area (compound/ward) → community (block). */
export type GeoLevel = 'province' | 'district' | 'area' | 'community';

export const LEVEL_ORDER: readonly GeoLevel[] = ['province', 'district', 'area', 'community'];

export interface GeoNode {
  id: string;
  name: string;
  level: GeoLevel;
  parentId: string | null;
  /** Other spellings a report's `areaCode` may use. */
  aliases?: string[];
  /** Value to send to the inbox filter; defaults to `name`. */
  areaCode?: string;
  /** [lng, lat] label/bubble position. */
  centroid: [number, number];
}

export type BoundaryCollection = FeatureCollection<Polygon | MultiPolygon, { id: string }>;

/** Shape of public/geo/lusaka-province.json (written by scripts/build-geo.mjs). */
export interface GeoHierarchy {
  generatedAt?: string;
  /** Attribution lines shown under the map. */
  sources?: string[];
  nodes: GeoNode[];
  /** Polygons keyed by node id. Nodes without a polygon render as bubbles. */
  boundaries: BoundaryCollection;
}

export interface AreaFeatureProps {
  id: string;
  name: string;
  level: GeoLevel;
  total: number;
  fresh: number;
  /** True when the feature is outside the active district/area focus and should be dimmed. */
  dimmed?: boolean;
  /** True when the feature represents an approximate centroid point rather than a surveyed polygon. */
  approximate?: boolean;
}
