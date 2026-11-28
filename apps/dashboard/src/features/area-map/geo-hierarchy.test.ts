import { describe, it, expect } from 'vitest';
import {
  aggregate,
  buildHeatFeatures,
  buildIndex,
  buildMapFeatures,
  busiestChild,
  childrenLabel,
  featureBounds,
  indexBoundaries,
  normaliseName,
  pathTo,
} from './geo-hierarchy';
import type { GeoNode } from './geo-types';

const nodes: GeoNode[] = [
  { id: 'p', name: 'Lusaka Province', level: 'province', parentId: null, centroid: [28, -15] },
  { id: 'd', name: 'Lusaka', level: 'district', parentId: 'p', centroid: [28, -15] },
  { id: 'a', name: 'Matero', level: 'area', parentId: 'd', aliases: ['Matero Compound'], centroid: [28.1, -15.1] },
  { id: 'c', name: 'Matero', level: 'community', parentId: 'a', areaCode: 'Matero/Block 4', centroid: [28.1, -15.1] },
];

describe('geo hierarchy', () => {
  it('normalises names', () => {
    expect(normaliseName(' Kalingalinga ')).toBe('kalingalinga');
    expect(normaliseName('Chilanga-Lusaka')).toBe('chilangalusaka');
  });

  it('resolves by name, alias and areaCode; deeper level wins on a name clash', () => {
    const i = buildIndex(nodes);
    expect(i.resolve('matero')?.id).toBe('c');
    expect(i.resolve('Matero Compound')?.id).toBe('a');
    expect(i.resolve('Matero/Block 4')?.id).toBe('c');
    expect(i.resolve('Lusaka')?.id).toBe('d');
    expect(i.resolve('Atlantis')).toBeNull();
    expect(i.resolve(null)).toBeNull();
  });

  it('rolls counts up through every ancestor and counts unmapped', () => {
    const i = buildIndex(nodes);
    const { counts, unmapped } = aggregate(
      [
        { areaCode: 'Matero Compound', status: 'new', category: 'theft' },
        { areaCode: 'Matero Compound', status: 'closed', category: 'theft' },
        { areaCode: 'Lusaka', status: 'new', category: 'drugs' },
        { areaCode: 'Nowhere', status: 'new', category: 'drugs' },
      ],
      i,
    );
    expect(unmapped).toBe(1);
    expect(counts.get('a')).toEqual({
      total: 2,
      fresh: 1,
      categories: { theft: 2 },
      statuses: { new: 1, closed: 1 },
    });
    expect(counts.get('d')?.total).toBe(3);
    expect(counts.get('p')?.total).toBe(3);
    expect(busiestChild('d', i, counts)?.node.id).toBe('a');
    expect(pathTo(i, 'c').map((n) => n.id)).toEqual(['p', 'd', 'a', 'c']);
  });

  it('draws polygons where known and bubbles otherwise, and builds heat points', () => {
    const i = buildIndex(nodes);
    const b = indexBoundaries({
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: { id: 'a' }, geometry: { type: 'Polygon', coordinates: [[[1, 2], [3, 2], [3, 4], [1, 4], [1, 2]]] } }],
    });
    const fc = buildMapFeatures([nodes[2], nodes[3]], b, new Map());
    expect(fc.features.map((f) => f.geometry.type)).toEqual(['Polygon', 'Point']);
    expect(fc.features.map((f) => f.properties.approximate)).toEqual([false, true]);
    const heat = buildHeatFeatures([nodes[2], nodes[3]], new Map());
    expect(heat.features.every((f) => f.geometry.type === 'Point')).toBe(true);
    expect(featureBounds(fc)).toEqual([[1, -15.1], [28.1, 4]]);
    expect(featureBounds({ type: 'FeatureCollection', features: [] })).toBeNull();
    expect(childrenLabel(i.childrenOf('d'))).toBe('areas');
    expect(childrenLabel([nodes[2], nodes[3]])).toBe('places');
  });
});
