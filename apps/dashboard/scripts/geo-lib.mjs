// Pure helpers for building the Report Safe boundary hierarchy (no network, no deps).

export const normaliseName = (s) =>
  String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

export const slug = (s) =>
  String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const polygonsOf = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);

export function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export const pointInGeometry = (pt, g) =>
  polygonsOf(g).some((poly) => pointInRing(pt, poly[0]) && !poly.slice(1).some((h) => pointInRing(pt, h)));

export function bboxOfGeometry(g) {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const visit = (c) => {
    if (typeof c[0] === 'number') { w = Math.min(w, c[0]); e = Math.max(e, c[0]); s = Math.min(s, c[1]); n = Math.max(n, c[1]); }
    else c.forEach(visit);
  };
  visit(g.coordinates);
  return [w, s, e, n];
}

function ringCentroid(ring) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x0, y0] = ring[j], [x1, y1] = ring[i];
    const f = x0 * y1 - x1 * y0;
    a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
  }
  return { area: a / 2, point: a === 0 ? null : [cx / (6 * (a / 2)), cy / (6 * (a / 2))] };
}

/** Centroid of the largest polygon's outer ring; bbox centre as a fallback. */
export function centroidOfGeometry(g) {
  let best = null;
  for (const poly of polygonsOf(g)) {
    const c = ringCentroid(poly[0]);
    if (c.point && (!best || Math.abs(c.area) > Math.abs(best.area))) best = c;
  }
  if (best) return best.point;
  const [w, s, e, n] = bboxOfGeometry(g);
  return [(w + e) / 2, (s + n) / 2];
}

const dist2 = ([x1, y1], [x2, y2]) => (x1 - x2) ** 2 + (y1 - y2) ** 2;
const round = (c) => (typeof c[0] === 'number' ? c.map((v) => Math.round(v * 1e5) / 1e5) : c.map(round));
const cleanGeom = (g) => ({ type: g.type, coordinates: round(g.coordinates) });
const rank = { province: 0, district: 1, area: 2, community: 3 };

/**
 * @param {object} input
 * @param {object} input.provinceFeature   GeoJSON Feature (Polygon/MultiPolygon)
 * @param {string} input.provinceName
 * @param {object[]} input.districtFeatures Features whose properties.name is the district name
 * @param {string[]} input.detailDistricts  Districts to break down into areas/communities
 * @param {{name:string, level:'area'|'community', centroid:[number,number], geometry?:object}[]} input.places
 * @param {object[]} [input.overrides]      Features with properties.name (+ level & parent to create new nodes)
 * @param {number} [input.maxParentGap]     Max degrees (~111 km each) to attach a polygon-less community to an area
 */
export function assembleHierarchy({
  provinceFeature, provinceName, districtFeatures, detailDistricts, places, overrides = [], maxParentGap = 0.05,
}) {
  const nodes = [];
  const boundaries = new Map();
  const stats = { places: places.length, droppedOutside: 0, duplicates: 0, orphanCommunities: 0, overridesApplied: 0, overridesCreated: 0, overridesUnmatched: 0 };

  const add = (node, geometry) => {
    nodes.push(node);
    if (geometry) boundaries.set(node.id, cleanGeom(geometry));
  };
  const centroidOf = (g) => centroidOfGeometry(g).map((v) => Math.round(v * 1e5) / 1e5);

  const provId = `p-${slug(provinceName)}`;
  add({ id: provId, name: provinceName, level: 'province', parentId: null, centroid: centroidOf(provinceFeature.geometry) }, provinceFeature.geometry);

  const detail = new Set(detailDistricts.map(normaliseName));
  const districts = districtFeatures.map((f) => {
    const node = { id: `d-${slug(f.properties.name)}`, name: f.properties.name, level: 'district', parentId: provId, centroid: centroidOf(f.geometry) };
    add(node, f.geometry);
    return { node, geometry: f.geometry, detailed: detail.has(normaliseName(f.properties.name)) };
  });
  const detailed = districts.filter((d) => d.detailed);

  // Places → district (point-in-polygon on the centroid), dedupe, prefer polygons.
  const seen = new Map();
  for (const p of places) {
    const d = detailed.find((x) => pointInGeometry(p.centroid, x.geometry));
    if (!d) { stats.droppedOutside++; continue; }
    const key = `${d.node.id}|${p.level}|${normaliseName(p.name)}`;
    const prev = seen.get(key);
    if (prev) { stats.duplicates++; if (!prev.place.geometry && p.geometry) prev.place = p; continue; }
    seen.set(key, { place: p, district: d });
  }
  const entries = [...seen.values()];

  const areaNodes = [];
  for (const { place, district } of entries.filter((e) => e.place.level === 'area')) {
    const node = { id: `a-${slug(district.node.name)}-${slug(place.name)}`, name: place.name, level: 'area', parentId: district.node.id, centroid: place.geometry ? centroidOf(place.geometry) : place.centroid.map((v) => Math.round(v * 1e5) / 1e5) };
    add(node, place.geometry);
    areaNodes.push(node);
  }

  for (const { place, district } of entries.filter((e) => e.place.level === 'community')) {
    const inDistrict = areaNodes.filter((a) => a.parentId === district.node.id);
    let parent = inDistrict.find((a) => boundaries.has(a.id) && pointInGeometry(place.centroid, boundaries.get(a.id)));
    if (!parent) {
      const nearest = inDistrict.map((a) => ({ a, d: dist2(a.centroid, place.centroid) })).sort((x, y) => x.d - y.d)[0];
      if (nearest && nearest.d <= maxParentGap ** 2) parent = nearest.a;
    }
    if (!parent) stats.orphanCommunities++;
    const parentNode = parent ?? district.node;
    add({ id: `c-${slug(parentNode.name)}-${slug(place.name)}`, name: place.name, level: 'community', parentId: parentNode.id, centroid: place.geometry ? centroidOf(place.geometry) : place.centroid.map((v) => Math.round(v * 1e5) / 1e5) }, place.geometry);
  }

  // Hand-curated overrides: attach real polygons by name, or create a node if level+parent are given.
  for (const f of overrides) {
    const { name, level, parent } = f.properties ?? {};
    const hit = nodes.filter((n) => normaliseName(n.name) === normaliseName(name)).sort((a, b) => rank[b.level] - rank[a.level])[0];
    if (hit) {
      boundaries.set(hit.id, cleanGeom(f.geometry));
      hit.centroid = centroidOf(f.geometry);
      stats.overridesApplied++;
    } else if (level && parent) {
      const p = nodes.find((n) => normaliseName(n.name) === normaliseName(parent));
      if (!p) { stats.overridesUnmatched++; continue; }
      add({ id: `${level[0]}-${slug(p.name)}-${slug(name)}`, name, level, parentId: p.id, centroid: centroidOf(f.geometry) }, f.geometry);
      stats.overridesCreated++;
    } else stats.overridesUnmatched++;
  }

  return {
    nodes,
    boundaries: { type: 'FeatureCollection', features: [...boundaries].map(([id, geometry]) => ({ type: 'Feature', properties: { id }, geometry })) },
    stats,
  };
}
