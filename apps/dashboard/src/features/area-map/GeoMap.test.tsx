// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { FeatureCollection, Geometry, Point } from 'geojson';
import type { AreaFeatureProps } from './geo-types';

// Minimal stand-in for MapLibre so the wiring can be tested without WebGL.
const h = vi.hoisted(() => {
  const state: { map: any } = { map: null };
  class FakeMap {
    handlers: Record<string, ((e: any) => void)[]> = {};
    layers: any[] = [];
    sources: Record<string, any> = {};
    filters: Record<string, unknown> = {};
    layoutProps: Record<string, Record<string, unknown>> = {};
    paintProps: Record<string, Record<string, unknown>> = {};
    fitBounds = vi.fn();
    setMaxBounds = vi.fn();
    removed = false;
    constructor(public opts: any) { state.map = this; }
    addControl = vi.fn();
    getCanvas = () => ({ style: {} as Record<string, string> });
    on(type: string, a: any, b?: any) {
      const key = b ? `${type}:${a}` : type;
      (this.handlers[key] ??= []).push(b ?? a);
    }
    fire(key: string, e?: any) { this.handlers[key]?.forEach((f) => f(e)); }
    addSource(id: string, src: any) {
      this.sources[id] = { ...src, setData: vi.fn((d: unknown) => (this.sources[id].data = d)) };
    }
    getSource = (id: string) => this.sources[id];
    addLayer(l: any) { this.layers.push(l); }
    setFilter(id: string, f: unknown) { this.filters[id] = f; }
    setLayoutProperty(id: string, prop: string, val: unknown) {
      (this.layoutProps[id] ??= {})[prop] = val;
    }
    setPaintProperty(id: string, prop: string, val: unknown) {
      (this.paintProps[id] ??= {})[prop] = val;
    }
    remove() { this.removed = true; }
  }
  return { state, FakeMap, NavigationControl: class {} };
});

vi.mock('maplibre-gl', () => ({ Map: h.FakeMap, NavigationControl: h.NavigationControl }));

import GeoMap, { HEAT_SOURCE_ID, LAYERS, SOURCE_ID, type MapDisplayMode } from './GeoMap';

type Fc = FeatureCollection<Geometry, AreaFeatureProps>;
type HeatFc = FeatureCollection<Point, AreaFeatureProps>;

const fc = (ids: string[]): Fc => ({
  type: 'FeatureCollection',
  features: ids.map((id, i) => ({
    type: 'Feature',
    properties: { id, name: id, level: 'area', total: i, fresh: 0 },
    geometry: { type: 'Point', coordinates: [28 + i * 0.1, -15.4] },
  })),
});

const heatFc = (ids: string[]): HeatFc => ({
  type: 'FeatureCollection',
  features: ids.map((id, i) => ({
    type: 'Feature',
    properties: { id, name: id, level: 'area', total: i, fresh: 0 },
    geometry: { type: 'Point', coordinates: [28 + i * 0.1, -15.4] },
  })),
});

describe('GeoMap', () => {
  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    h.state.map = null;
  });

  it('adds sources and layers on load, fits bounds, toggles heat mode, shows hover tooltip, and tracks selection', async () => {
    const container = document.createElement('div');
    const root = createRoot(container);
    const onSelect = vi.fn();
    const render = (
      ids: string[],
      selectedId: string | null,
      mode: MapDisplayMode = 'boundaries',
      maxBounds?: [[number, number], [number, number]],
    ) =>
      act(async () =>
        root.render(
          <GeoMap
            features={fc(ids)}
            heatFeatures={heatFc(ids)}
            mode={mode}
            selectedId={selectedId}
            maxBounds={maxBounds}
            onSelect={onSelect}
          />,
        ),
      );

    await render(['a', 'b'], null, 'boundaries', [[27.6, -16.1], [30.1, -15.1]]);
    const map = h.state.map;
    expect(map).toBeTruthy();
    expect(map.opts.maxBounds).toBeTruthy();

    await act(async () => map.fire('load'));
    expect(map.sources[SOURCE_ID].promoteId).toBe('id');
    expect(map.sources[HEAT_SOURCE_ID]).toBeTruthy();
    expect(map.layers.map((l: any) => l.id)).toEqual(Object.values(LAYERS));
    expect(map.fitBounds).toHaveBeenCalledTimes(1);
    expect(map.setMaxBounds).toHaveBeenCalledTimes(1);

    // Hover tooltip on mousemove / mouseleave
    await act(async () => {
      map.fire(`mousemove:${LAYERS.points}`, {
        features: [{ properties: { id: 'a', name: 'Matero', total: 4 } }],
        point: { x: 40, y: 50 },
      });
    });
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain('Matero');
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain('4 reports');

    await act(async () => map.fire(`mouseleave:${LAYERS.points}`));
    expect(container.querySelector('[role="tooltip"]')).toBeNull();

    // Click on polygon/bubble selects by feature id
    map.fire(`click:${LAYERS.fill}`, { features: [{ properties: { id: 'b' } }] });
    map.fire(`click:${LAYERS.points}`, { features: [{ properties: { id: 'a' } }] });
    expect(onSelect.mock.calls).toEqual([['b'], ['a']]);

    // Toggle to heat mode + new data + selection
    await render(['x'], 'x', 'heat', [[27.6, -16.1], [30.1, -15.1]]);
    expect(map.sources[SOURCE_ID].setData).toHaveBeenCalled();
    expect(map.sources[HEAT_SOURCE_ID].setData).toHaveBeenCalled();
    expect(map.layoutProps[LAYERS.heat]?.visibility).toBe('visible');
    expect(map.layoutProps[LAYERS.points]?.visibility).toBe('none');
    expect(map.filters[LAYERS.selected]).toEqual(['==', ['get', 'id'], 'x']);

    await act(async () => root.unmount());
    expect(map.removed).toBe(true);
  });
});
