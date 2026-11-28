import type { Feature, FeatureCollection, Geometry, Point } from 'geojson';
import {
  LEVEL_ORDER,
  type AreaFeatureProps,
  type BoundaryCollection,
  type GeoLevel,
  type GeoNode,
} from './geo-types';

export interface ReportLike {
  areaCode?: string | null;
  status: string;
  category: string;
}

export interface Counts {
  total: number;
  /** Reports with status `new`. */
  fresh: number;
  categories: Record<string, number>;
  statuses: Record<string, number>;
}

export interface GeoIndex {
  root: GeoNode;
  byId: Map<string, GeoNode>;
  childrenOf: (id: string) => GeoNode[];
  resolve: (areaCode: string | null | undefined) => GeoNode | null;
}

export const normaliseName = (s: string): string =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

const levelRank = (l: GeoLevel) => LEVEL_ORDER.indexOf(l);

export function buildIndex(nodes: GeoNode[]): GeoIndex {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const children = new Map<string, GeoNode[]>();
  for (const n of nodes) {
    if (n.parentId === null) continue;
    const list = children.get(n.parentId) ?? [];
    list.push(n);
    children.set(n.parentId, list);
  }
  for (const list of children.values()) list.sort((a, b) => a.name.localeCompare(b.name));

  const root = nodes.find((n) => n.parentId === null);
  if (!root) throw new Error('Geo hierarchy has no root node');

  // Same name at several levels → the deeper (more specific) node wins.
  const byName = new Map<string, GeoNode>();
  for (const n of nodes) {
    for (const label of [n.name, n.areaCode, ...(n.aliases ?? [])]) {
      if (!label) continue;
      const key = normaliseName(label);
      const prev = byName.get(key);
      if (!prev || levelRank(n.level) > levelRank(prev.level)) byName.set(key, n);
    }
  }

  return {
    root,
    byId,
    childrenOf: (id) => children.get(id) ?? [],
    resolve: (code) => (code ? (byName.get(normaliseName(code)) ?? null) : null),
  };
}

/** Root → node, inclusive. */
export function pathTo(index: GeoIndex, id: string): GeoNode[] {
  const out: GeoNode[] = [];
  let cur = index.byId.get(id);
  while (cur) {
    out.unshift(cur);
    cur = cur.parentId ? index.byId.get(cur.parentId) : undefined;
  }
  return out;
}

/** Counts per node, rolled up to every ancestor. Reports that match no node are `unmapped`. */
export function aggregate(reports: ReportLike[], index: GeoIndex) {
  const counts = new Map<string, Counts>();
  let unmapped = 0;
  for (const r of reports) {
    const node = index.resolve(r.areaCode);
    if (!node) {
      unmapped += 1;
      continue;
    }
    for (const n of pathTo(index, node.id)) {
      const c = counts.get(n.id) ?? { total: 0, fresh: 0, categories: {}, statuses: {} };
      c.total += 1;
      if (r.status === 'new') c.fresh += 1;
      c.categories[r.category] = (c.categories[r.category] ?? 0) + 1;
      c.statuses[r.status] = (c.statuses[r.status] ?? 0) + 1;
      counts.set(n.id, c);
    }
  }
  return { counts, unmapped };
}

export const EMPTY_COUNTS: Counts = { total: 0, fresh: 0, categories: {}, statuses: {} };

/** Returns the child node with the highest report count, or null if none have reports. */
export function busiestChild(
  nodeId: string,
  index: GeoIndex,
  counts: Map<string, Counts>,
): { node: GeoNode; total: number } | null {
  const children = index.childrenOf(nodeId);
  let best: { node: GeoNode; total: number } | null = null;
  for (const child of children) {
    const total = counts.get(child.id)?.total ?? 0;
    if (total > 0 && (!best || total > best.total)) {
      best = { node: child, total };
    }
  }
  return best;
}

export function indexBoundaries(fc: BoundaryCollection) {
  return new Map(fc.features.map((f) => [f.properties.id, f]));
}

/** Polygon where we have one, otherwise a point at the node's centroid. */
export function buildMapFeatures(
  children: GeoNode[],
  boundaries: ReturnType<typeof indexBoundaries>,
  counts: Map<string, Counts>,
  options?: { dimmedNodes?: GeoNode[]; provinceNode?: GeoNode },
): FeatureCollection<Geometry, AreaFeatureProps> {
  const features: Feature<Geometry, AreaFeatureProps>[] = [];

  if (options?.provinceNode) {
    const provPoly = boundaries.get(options.provinceNode.id);
    if (provPoly) {
      const pc = counts.get(options.provinceNode.id) ?? EMPTY_COUNTS;
      features.push({
        type: 'Feature',
        properties: {
          id: options.provinceNode.id,
          name: options.provinceNode.name,
          level: 'province',
          total: pc.total,
          fresh: pc.fresh,
          dimmed: true,
        },
        geometry: provPoly.geometry,
      });
    }
  }

  for (const d of options?.dimmedNodes ?? []) {
    const poly = boundaries.get(d.id);
    if (!poly) continue;
    const dc = counts.get(d.id) ?? EMPTY_COUNTS;
    features.push({
      type: 'Feature',
      properties: {
        id: d.id,
        name: d.name,
        level: d.level,
        total: dc.total,
        fresh: dc.fresh,
        dimmed: true,
      },
      geometry: poly.geometry,
    });
  }

  for (const n of children) {
    const c = counts.get(n.id) ?? EMPTY_COUNTS;
    const poly = boundaries.get(n.id);
    const properties: AreaFeatureProps = {
      id: n.id,
      name: n.name,
      level: n.level,
      total: c.total,
      fresh: c.fresh,
      dimmed: false,
      approximate: !poly,
    };
    features.push(
      poly
        ? { type: 'Feature', properties, geometry: poly.geometry }
        : { type: 'Feature', properties, geometry: { type: 'Point', coordinates: n.centroid } },
    );
  }

  return { type: 'FeatureCollection', features };
}

/** Point features at each node's centroid for the area-level density heat map layer. */
export function buildHeatFeatures(
  nodes: GeoNode[],
  counts: Map<string, Counts>,
): FeatureCollection<Point, AreaFeatureProps> {
  return {
    type: 'FeatureCollection',
    features: nodes.map((n) => {
      const c = counts.get(n.id) ?? EMPTY_COUNTS;
      return {
        type: 'Feature',
        properties: {
          id: n.id,
          name: n.name,
          level: n.level,
          total: c.total,
          fresh: c.fresh,
        },
        geometry: { type: 'Point', coordinates: n.centroid },
      };
    }),
  };
}

/** [[west, south], [east, north]] or null when empty. */
export function featureBounds(
  fc: FeatureCollection<Geometry>,
): [[number, number], [number, number]] | null {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const visit = (c: unknown): void => {
    if (Array.isArray(c) && typeof c[0] === 'number') {
      const [x, y] = c as number[];
      w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y);
    } else if (Array.isArray(c)) c.forEach(visit);
  };
  for (const f of fc.features) {
    if (f.geometry.type !== 'GeometryCollection') visit(f.geometry.coordinates);
  }
  return Number.isFinite(w) ? [[w, s], [e, n]] : null;
}

export function childrenLabel(children: GeoNode[]): string {
  const levels = new Set(children.map((c) => c.level));
  if (levels.size !== 1) return 'places';
  const [l] = levels;
  return { province: 'provinces', district: 'districts', area: 'areas', community: 'communities' }[l];
}

export const LEVEL_LABEL: Record<GeoLevel, string> = {
  province: 'Province',
  district: 'District',
  area: 'Area',
  community: 'Community / block',
};
