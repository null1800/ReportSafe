#!/usr/bin/env node
/**
 * Builds public/geo/lusaka-province.json — the province → district → area → community
 * hierarchy that AreaMapPage draws.
 *
 *   District polygons   geoBoundaries gbOpen (ADM1 + ADM2), fetched via its API
 *   Areas / communities OpenStreetMap place=suburb|quarter (areas) and
 *                       place=neighbourhood|hamlet|village|locality (communities), via Overpass
 *   Real polygons       drop GeoJSON files in scripts/geo-overrides/ (see README) to replace
 *                       OSM points with surveyed ward/compound/block boundaries
 *
 * Usage: node scripts/build-geo.mjs [--no-osm]      Needs Node 18+ and internet access.
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { assembleHierarchy, bboxOfGeometry, centroidOfGeometry, normaliseName, pointInGeometry } from './geo-lib.mjs';

const ISO = 'ZMB';
const PROVINCE = 'Lusaka';
const DISTRICTS = ['Lusaka', 'Chilanga', 'Chongwe', 'Kafue', 'Luangwa', 'Rufunsa', 'Shibuyunji', 'Chirundu'];
const DETAIL = ['Lusaka', 'Chilanga', 'Chongwe', 'Kafue']; // districts broken down into areas/communities
const OUT = 'public/geo/lusaka-province.json';
const OVERRIDES_DIR = 'scripts/geo-overrides';
const OVERPASS = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';
const UA = 'report-safe-geo-build/1.0';
const useOsm = !process.argv.includes('--no-osm');

for (const evt of ['uncaughtException', 'unhandledRejection']) {
  process.on(evt, (e) => {
    console.error(`\nBuild failed: ${e?.cause?.message ?? e?.message ?? e}`);
    process.exit(1);
  });
}

async function getJson(url, init) {
  const res = await fetch(url, { ...init, headers: { 'User-Agent': UA, ...init?.headers } });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  const text = await res.text();
  if (text.startsWith('version https://git-lfs')) throw new Error(`${url} returned a Git LFS pointer, not data`);
  return JSON.parse(text);
}

async function geoBoundaries(level) {
  let meta = await getJson(`https://www.geoboundaries.org/api/current/gbOpen/${ISO}/${level}/`);
  if (Array.isArray(meta)) meta = meta[0];
  const url = meta?.simplifiedGeometryGeoJSON ?? meta?.gjDownloadURL;
  if (!url) throw new Error(`geoBoundaries gave no download URL for ${ISO} ${level}`);
  const fc = await getJson(url);
  if (fc.type !== 'FeatureCollection') throw new Error(`${level}: not a FeatureCollection`);
  return { fc, meta };
}

const shapeName = (f) => f.properties?.shapeName ?? f.properties?.name ?? '';
function pick(features, name) {
  const want = normaliseName(name);
  return features.find((f) => normaliseName(shapeName(f)) === want)
    ?? features.find((f) => normaliseName(shapeName(f)).startsWith(want));
}

const AREA_TAGS = new Set(['suburb', 'quarter']);
const COMMUNITY_TAGS = new Set(['neighbourhood', 'hamlet', 'village', 'locality']);

function toPlace(el) {
  const name = el.tags?.name;
  const place = el.tags?.place;
  const level = AREA_TAGS.has(place) ? 'area' : COMMUNITY_TAGS.has(place) ? 'community' : null;
  if (!name || !level) return null;
  if (el.type === 'node') return { name, level, centroid: [el.lon, el.lat] };
  const g = el.geometry;
  if (el.type === 'way' && g?.length >= 4 && g[0].lat === g.at(-1).lat && g[0].lon === g.at(-1).lon) {
    const geometry = { type: 'Polygon', coordinates: [g.map((p) => [p.lon, p.lat])] };
    return { name, level, geometry, centroid: centroidOfGeometry(geometry) };
  }
  return el.center ? { name, level, centroid: [el.center.lon, el.center.lat] } : null;
}

async function fetchOsmPlaces(bbox) {
  const [w, s, e, n] = bbox;
  const q = `[out:json][timeout:180];
(node["place"~"^(suburb|quarter|neighbourhood|hamlet|village|locality)$"]["name"](${s},${w},${n},${e});
 way["place"~"^(suburb|quarter|neighbourhood|hamlet|village|locality)$"]["name"](${s},${w},${n},${e}););
out center geom;`;
  const data = await getJson(OVERPASS, { method: 'POST', body: new URLSearchParams({ data: q }) });
  return (data.elements ?? []).map(toPlace).filter(Boolean);
}

async function readOverrides() {
  if (!existsSync(OVERRIDES_DIR)) return [];
  const files = (await readdir(OVERRIDES_DIR)).filter((f) => f.endsWith('.geojson') || f.endsWith('.json'));
  const out = [];
  for (const f of files) out.push(...JSON.parse(await readFile(`${OVERRIDES_DIR}/${f}`, 'utf8')).features);
  return out;
}

console.log('Fetching geoBoundaries ADM1/ADM2…');
const [adm1, adm2] = await Promise.all([geoBoundaries('ADM1'), geoBoundaries('ADM2')]);
const provinceFeature = pick(adm1.fc.features, PROVINCE);
if (!provinceFeature) throw new Error(`No ADM1 feature named "${PROVINCE}". Names seen: ${adm1.fc.features.map(shapeName).join(', ')}`);

const districtFeatures = [];
const missing = [];
for (const name of DISTRICTS) {
  const f = pick(adm2.fc.features, name);
  if (!f) { missing.push(name); continue; }
  if (!pointInGeometry(centroidOfGeometry(f.geometry), provinceFeature.geometry))
    console.warn(`⚠ ${name}: centroid is outside the ${PROVINCE} province polygon — wrong feature matched?`);
  districtFeatures.push({ type: 'Feature', properties: { name }, geometry: f.geometry });
}
if (missing.length) console.warn(`⚠ Districts not found in ADM2: ${missing.join(', ')}`);

let places = [];
if (useOsm) {
  const detail = districtFeatures.filter((f) => DETAIL.map(normaliseName).includes(normaliseName(f.properties.name)));
  const boxes = detail.map((f) => bboxOfGeometry(f.geometry));
  const bbox = [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[2])), Math.max(...boxes.map((b) => b[3]))];
  console.log('Fetching OpenStreetMap places via Overpass (can take a minute)…');
  places = await fetchOsmPlaces(bbox);
  console.log(`  ${places.length} named places (${places.filter((p) => p.geometry).length} with polygons)`);
}

const overrides = await readOverrides();
const { nodes, boundaries, stats } = assembleHierarchy({
  provinceName: `${PROVINCE} Province`, provinceFeature, districtFeatures, detailDistricts: DETAIL, places, overrides,
});

const sources = [`geoBoundaries gbOpen (${adm2.meta?.boundaryLicense ?? 'see geoboundaries.org'})`];
if (useOsm) sources.push('© OpenStreetMap contributors (ODbL)');
if (overrides.length) sources.push('local boundary overrides');

await mkdir('public/geo', { recursive: true });
await writeFile(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), sources, nodes, boundaries }));

const by = (l) => nodes.filter((n) => n.level === l).length;
console.log(`\nWrote ${OUT}: ${by('district')} districts, ${by('area')} areas, ${by('community')} communities; ${boundaries.features.length} polygons`);
console.log('Stats:', stats);
if (useOsm && by('area') === 0) console.warn('⚠ No areas found. Add polygons under scripts/geo-overrides/.');
const areaPolys = nodes.filter((n) => n.level === 'area' && boundaries.features.some((f) => f.properties.id === n.id)).length;
console.log(`Areas with polygons: ${areaPolys}/${by('area')} — the rest draw as bubbles until you supply boundaries.`);
