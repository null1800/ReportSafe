// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { assembleHierarchy, centroidOfGeometry, pointInGeometry } from './geo-lib.mjs';

const sq = (x, y, s = 1) => ({ type: 'Polygon', coordinates: [[[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]]] });
const donut = { type: 'Polygon', coordinates: [sq(0, 0, 10).coordinates[0], sq(4, 4, 2).coordinates[0]] };

describe('geo-lib', () => {
  it('point-in-polygon respects holes; centroid of a square is its middle', () => {
    expect(pointInGeometry([1, 1], donut)).toBe(true);
    expect(pointInGeometry([5, 5], donut)).toBe(false);
    expect(centroidOfGeometry(sq(0, 0, 2))).toEqual([1, 1]);
  });

  it('builds province → district → area → community and reports what it dropped', () => {
    const { nodes, boundaries, stats } = assembleHierarchy({
      provinceName: 'Test Province',
      provinceFeature: { type: 'Feature', properties: {}, geometry: sq(0, 0, 10) },
      districtFeatures: [
        { type: 'Feature', properties: { name: 'Alpha' }, geometry: sq(0, 0, 5) },
        { type: 'Feature', properties: { name: 'Beta' }, geometry: sq(5, 0, 5) },
      ],
      detailDistricts: ['Alpha'],
      places: [
        { name: 'Matero', level: 'area', centroid: [1, 1], geometry: sq(0.5, 0.5, 2) },
        { name: 'Matero', level: 'area', centroid: [1, 1] }, // duplicate, no polygon
        { name: 'Woodlands', level: 'area', centroid: [4, 4] }, // point only
        { name: 'Block 1', level: 'community', centroid: [1.2, 1.2] }, // inside Matero polygon
        { name: 'Block 2', level: 'community', centroid: [4.01, 4.01] }, // near Woodlands centroid
        { name: 'Far Hamlet', level: 'community', centroid: [0.1, 4.9] }, // nowhere near an area
        { name: 'In Beta', level: 'area', centroid: [7, 1] }, // Beta is not detailed
        { name: 'Elsewhere', level: 'area', centroid: [50, 50] },
      ],
    });
    const byName = Object.fromEntries(nodes.map((n) => [n.name, n]));
    expect(byName['Alpha'].parentId).toBe(byName['Test Province'].id);
    expect(byName['Matero'].parentId).toBe(byName['Alpha'].id);
    expect(byName['Block 1'].parentId).toBe(byName['Matero'].id);
    expect(byName['Block 2'].parentId).toBe(byName['Woodlands'].id);
    expect(byName['Far Hamlet'].parentId).toBe(byName['Alpha'].id);
    expect(byName['In Beta']).toBeUndefined();
    expect(stats).toMatchObject({ duplicates: 1, orphanCommunities: 1, droppedOutside: 2 });
    const ids = new Set(boundaries.features.map((f) => f.properties.id));
    expect(ids.has(byName['Matero'].id)).toBe(true);
    expect(ids.has(byName['Woodlands'].id)).toBe(false);
  });

  it('applies overrides by name and can create new nodes', () => {
    const { nodes, boundaries, stats } = assembleHierarchy({
      provinceName: 'P',
      provinceFeature: { type: 'Feature', properties: {}, geometry: sq(0, 0, 10) },
      districtFeatures: [{ type: 'Feature', properties: { name: 'Alpha' }, geometry: sq(0, 0, 10) }],
      detailDistricts: ['Alpha'],
      places: [{ name: 'Matero', level: 'area', centroid: [1, 1] }],
      overrides: [
        { type: 'Feature', properties: { name: 'matero' }, geometry: sq(0, 0, 2) },
        { type: 'Feature', properties: { name: 'Kanyama', level: 'area', parent: 'Alpha' }, geometry: sq(6, 6, 2) },
        { type: 'Feature', properties: { name: 'Mystery' }, geometry: sq(8, 8) },
      ],
    });
    expect(stats).toMatchObject({ overridesApplied: 1, overridesCreated: 1, overridesUnmatched: 1 });
    const matero = nodes.find((n) => n.name === 'Matero');
    expect(boundaries.features.some((f) => f.properties.id === matero.id)).toBe(true);
    expect(nodes.find((n) => n.name === 'Kanyama').parentId).toBe(nodes.find((n) => n.name === 'Alpha').id);
  });
});
