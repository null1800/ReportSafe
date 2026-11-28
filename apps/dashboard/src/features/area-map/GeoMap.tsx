import { useEffect, useRef, useState } from 'react';
import {
  Map as MapLibreMap,
  NavigationControl,
  type ExpressionSpecification,
  type GeoJSONSource,
  type MapLayerMouseEvent,
  type StyleSpecification,
} from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { FeatureCollection, Geometry, Point } from 'geojson';
import { featureBounds } from './geo-hierarchy';
import type { AreaFeatureProps } from './geo-types';

/**
 * Dev default: OpenStreetMap raster tiles + MapLibre demo glyphs.
 * Both are fine for development only — OSM's tile policy forbids production-scale use
 * and the demo glyph server is not an SLA. Set VITE_MAP_STYLE_URL to a style from a
 * provider you pay for or self-host (MapTiler, Stadia, Protomaps, ...).
 */
const DEV_STYLE: StyleSpecification = {
  version: 8,
  glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
};

const STYLE: string | StyleSpecification = import.meta.env.VITE_MAP_STYLE_URL ?? DEV_STYLE;

export type MapDisplayMode = 'boundaries' | 'heat';

export const SOURCE_ID = 'areas';
export const HEAT_SOURCE_ID = 'heat-points';
export const LAYERS = {
  fill: 'area-fill',
  heat: 'area-heat',
  outlineProvince: 'area-outline-province',
  outlineDistrict: 'area-outline-district',
  outlineArea: 'area-outline-area',
  outlineCommunity: 'area-outline-community',
  selected: 'area-selected',
  points: 'area-points',
  labelsDistrict: 'area-labels-district',
  labelsArea: 'area-labels-area',
  labelsCommunity: 'area-labels-community',
} as const;

/** Keep in sync with the legend in AreaMapPage. */
export const DENSITY_STEPS: ReadonlyArray<{ min: number; color: string; label: string }> = [
  { min: 0, color: '#e2e8f0', label: '0 (no reports)' },
  { min: 1, color: '#fde68a', label: '1–2' },
  { min: 3, color: '#fdba74', label: '3–5' },
  { min: 6, color: '#f87171', label: '6–9' },
  { min: 10, color: '#b91c1c', label: '10+' },
];

const densityColor = (): ExpressionSpecification => [
  'step',
  ['get', 'total'],
  DENSITY_STEPS[0].color,
  ...DENSITY_STEPS.slice(1).flatMap((s) => [s.min, s.color]),
] as ExpressionSpecification;

type Collection = FeatureCollection<Geometry, AreaFeatureProps>;
type HeatCollection = FeatureCollection<Point, AreaFeatureProps>;

interface Props {
  features: Collection;
  heatFeatures: HeatCollection;
  mode: MapDisplayMode;
  selectedId: string | null;
  maxBounds?: [[number, number], [number, number]] | null;
  focusBounds?: [[number, number], [number, number]] | null;
  onSelect: (id: string) => void;
}

interface TooltipState {
  name: string;
  total: number;
  x: number;
  y: number;
}

const padBounds = (
  b: [[number, number], [number, number]] | null | undefined,
  pad = 0.12,
): [[number, number], [number, number]] | undefined =>
  b
    ? [
        [b[0][0] - pad, b[0][1] - pad],
        [b[1][0] + pad, b[1][1] + pad],
      ]
    : undefined;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function GeoMap({
  features,
  heatFeatures,
  mode,
  selectedId,
  maxBounds,
  focusBounds,
  onSelect,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const readyRef = useRef(false);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  // Latest props, readable from map callbacks without re-creating the map.
  const latest = useRef({ features, heatFeatures, mode, selectedId, maxBounds, focusBounds, onSelect });
  latest.current = { features, heatFeatures, mode, selectedId, maxBounds, focusBounds, onSelect };

  const applyData = () => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const { features: fc, heatFeatures: hfc, maxBounds: mb, focusBounds: fb } = latest.current;
    const padded = padBounds(mb);
    if (padded) {
      (map as MapLibreMap & { setMaxBounds?: (b: [[number, number], [number, number]]) => void }).setMaxBounds?.(
        padded,
      );
    }
    (map.getSource(SOURCE_ID) as GeoJSONSource | undefined)?.setData(fc);
    (map.getSource(HEAT_SOURCE_ID) as GeoJSONSource | undefined)?.setData(hfc);
    const bounds = fb ?? featureBounds(fc);
    if (bounds) {
      map.fitBounds(bounds, {
        padding: 32,
        maxZoom: 15,
        duration: prefersReducedMotion() ? 0 : 600,
      });
    }
  };

  const applyMode = () => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const isHeat = latest.current.mode === 'heat';
    const setVis = (layerId: string, visible: boolean) => {
      (map as MapLibreMap & { setLayoutProperty?: (id: string, prop: string, val: unknown) => void }).setLayoutProperty?.(
        layerId,
        'visibility',
        visible ? 'visible' : 'none',
      );
    };
    const setPaint = (layerId: string, prop: string, val: unknown) => {
      (map as MapLibreMap & { setPaintProperty?: (id: string, prop: string, val: unknown) => void }).setPaintProperty?.(
        layerId,
        prop,
        val,
      );
    };
    setVis(LAYERS.heat, isHeat);
    setVis(LAYERS.points, !isHeat);
    setPaint(LAYERS.fill, 'fill-opacity', isHeat ? 0.12 : ['case', ['boolean', ['get', 'dimmed'], false], 0.14, 0.65]);
  };

  const applySelection = () => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    map.setFilter(LAYERS.selected, ['==', ['get', 'id'], latest.current.selectedId ?? '']);
  };

  useEffect(() => {
    if (!containerRef.current) return;
    const map = new MapLibreMap({
      container: containerRef.current,
      style: STYLE,
      center: [28.3, -15.4], // Lusaka Province; refit as soon as data arrives
      zoom: 8,
      maxBounds: padBounds(latest.current.maxBounds),
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');

    map.on('load', () => {
      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: latest.current.features,
        promoteId: 'id',
      });
      map.addSource(HEAT_SOURCE_ID, {
        type: 'geojson',
        data: latest.current.heatFeatures,
      });

      const isPoly: ExpressionSpecification = [
        'any',
        ['==', ['geometry-type'], 'Polygon'],
        ['==', ['geometry-type'], 'MultiPolygon'],
      ];
      const isPoint: ExpressionSpecification = ['==', ['geometry-type'], 'Point'];
      const notDimmed: ExpressionSpecification = ['!', ['boolean', ['get', 'dimmed'], false]];

      map.addLayer({
        id: LAYERS.fill,
        type: 'fill',
        source: SOURCE_ID,
        filter: isPoly,
        paint: {
          'fill-color': ['case', ['boolean', ['get', 'dimmed'], false], '#cbd5e1', densityColor()],
          'fill-opacity': ['case', ['boolean', ['get', 'dimmed'], false], 0.14, 0.65],
        },
      });

      // Smooth density glow placed at each place's centre (area-level counts only)
      map.addLayer({
        id: LAYERS.heat,
        type: 'heatmap',
        source: HEAT_SOURCE_ID,
        layout: { visibility: latest.current.mode === 'heat' ? 'visible' : 'none' },
        paint: {
          'heatmap-weight': ['interpolate', ['linear'], ['get', 'total'], 0, 0, 1, 0.35, 10, 1],
          'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 6, 1, 13, 2.2],
          'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 6, 22, 10, 38, 13, 54],
          'heatmap-opacity': 0.85,
          'heatmap-color': [
            'interpolate',
            ['linear'],
            ['heatmap-density'],
            0, 'rgba(0,0,0,0)',
            0.15, '#fde68a',
            0.4, '#fdba74',
            0.7, '#f87171',
            1, '#b91c1c',
          ],
        },
      });

      // Boundary lines by hierarchy level: heavy province, medium district, light area, dashed community
      map.addLayer({
        id: LAYERS.outlineProvince,
        type: 'line',
        source: SOURCE_ID,
        filter: ['all', isPoly, ['==', ['get', 'level'], 'province']],
        paint: { 'line-color': '#0f172a', 'line-width': 3 },
      });
      map.addLayer({
        id: LAYERS.outlineDistrict,
        type: 'line',
        source: SOURCE_ID,
        filter: ['all', isPoly, ['==', ['get', 'level'], 'district']],
        paint: { 'line-color': '#334155', 'line-width': 1.8 },
      });
      map.addLayer({
        id: LAYERS.outlineArea,
        type: 'line',
        source: SOURCE_ID,
        filter: ['all', isPoly, ['==', ['get', 'level'], 'area']],
        paint: { 'line-color': '#475569', 'line-width': 1.1 },
      });
      map.addLayer({
        id: LAYERS.outlineCommunity,
        type: 'line',
        source: SOURCE_ID,
        filter: ['all', isPoly, ['==', ['get', 'level'], 'community']],
        paint: { 'line-color': '#475569', 'line-width': 1.1, 'line-dasharray': [4, 3] },
      });

      map.addLayer({
        id: LAYERS.selected,
        type: 'line',
        source: SOURCE_ID,
        filter: ['==', ['get', 'id'], ''],
        paint: { 'line-color': '#0f172a', 'line-width': 3.5 },
      });

      map.addLayer({
        id: LAYERS.points,
        type: 'circle',
        source: SOURCE_ID,
        filter: isPoint,
        layout: { visibility: latest.current.mode === 'heat' ? 'none' : 'visible' },
        paint: {
          'circle-color': densityColor(),
          'circle-radius': ['interpolate', ['linear'], ['get', 'total'], 0, 7, 10, 20],
          'circle-stroke-color': '#0f172a',
          'circle-stroke-width': 1.5,
          'circle-opacity': 0.88,
        },
      });

      // Labels progressively appear by zoom level: districts first, then areas, then communities
      const labelLayout = {
        'text-field': ['get', 'name'],
        'text-font': ['Open Sans Regular', 'Arial Unicode MS Regular'],
        'text-size': 12,
        'text-anchor': 'top',
        'text-offset': [0, 0.6],
        'text-optional': true,
      } as const;
      const labelPaint = {
        'text-color': '#0f172a',
        'text-halo-color': '#ffffff',
        'text-halo-width': 1.5,
      } as const;

      map.addLayer({
        id: LAYERS.labelsDistrict,
        type: 'symbol',
        source: SOURCE_ID,
        minzoom: 0,
        filter: ['all', notDimmed, ['==', ['get', 'level'], 'district']],
        layout: labelLayout as never,
        paint: labelPaint,
      });
      map.addLayer({
        id: LAYERS.labelsArea,
        type: 'symbol',
        source: SOURCE_ID,
        minzoom: 9.5,
        filter: ['all', notDimmed, ['==', ['get', 'level'], 'area']],
        layout: labelLayout as never,
        paint: labelPaint,
      });
      map.addLayer({
        id: LAYERS.labelsCommunity,
        type: 'symbol',
        source: SOURCE_ID,
        minzoom: 11.5,
        filter: ['all', notDimmed, ['==', ['get', 'level'], 'community']],
        layout: labelLayout as never,
        paint: labelPaint,
      });

      for (const layer of [LAYERS.fill, LAYERS.points]) {
        map.on('click', layer, (e: MapLayerMouseEvent) => {
          const props = e.features?.[0]?.properties;
          if (props && !props.dimmed && typeof props.id === 'string') {
            latest.current.onSelect(props.id);
          }
        });
        map.on('mousemove', layer, (e: MapLayerMouseEvent) => {
          const props = e.features?.[0]?.properties;
          if (!props || props.dimmed || typeof props.name !== 'string') {
            setTooltip(null);
            map.getCanvas().style.cursor = '';
            return;
          }
          map.getCanvas().style.cursor = 'pointer';
          setTooltip({
            name: props.name,
            total: Number(props.total ?? 0),
            x: e.point?.x ?? 0,
            y: e.point?.y ?? 0,
          });
        });
        map.on('mouseleave', layer, () => {
          map.getCanvas().style.cursor = '';
          setTooltip(null);
        });
      }

      readyRef.current = true;
      applyData();
      applyMode();
      applySelection();
    });

    // Tile/glyph failures shouldn't take the page down; the area list still works.
    map.on('error', (e: unknown) =>
      console.warn('[GeoMap]', (e as { error?: Error }).error?.message ?? e),
    );

    return () => {
      readyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // The map is created once; data and selection flow through the refs above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(applyData, [features, heatFeatures, maxBounds, focusBounds]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(applyMode, [mode]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(applySelection, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="area-map__canvas-wrap">
      <div ref={containerRef} className="area-map__canvas" />
      {tooltip && (
        <div
          role="tooltip"
          className="area-map__tooltip"
          style={{ left: tooltip.x + 12, top: tooltip.y + 12 }}
        >
          <strong>{tooltip.name}</strong> · {tooltip.total}{' '}
          {tooltip.total === 1 ? 'report' : 'reports'}
        </div>
      )}
    </div>
  );
}
