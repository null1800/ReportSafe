import { lazy, Suspense, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { statusLabels } from '@reportsafe/ui-tokens';
import { officerClient } from '../lib/api';
import { loadGeoHierarchy } from '../features/area-map/geo-data';
import {
  EMPTY_COUNTS,
  type Counts,
  LEVEL_LABEL,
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
} from '../features/area-map/geo-hierarchy';
import { DENSITY_STEPS, type MapDisplayMode } from '../features/area-map/GeoMap';
import './AreaMapPage.css';

// MapLibre is large; keep it out of the main bundle.
const GeoMap = lazy(() => import('../features/area-map/GeoMap'));

const titleCase = (s: string) =>
  s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export default function AreaMapPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [mode, setMode] = useState<MapDisplayMode>('boundaries');

  const geoQuery = useQuery({
    queryKey: ['geo-hierarchy'],
    queryFn: ({ signal }) => loadGeoHierarchy(signal),
    staleTime: Infinity,
    retry: false,
  });
  const reportsQuery = useQuery({
    queryKey: ['officer-reports', 'area-map'],
    queryFn: () => officerClient.listReports(),
  });

  const reports = useMemo(() => reportsQuery.data?.reports ?? [], [reportsQuery.data]);
  const categories = useMemo(() => [...new Set(reports.map((r) => r.category))].sort(), [reports]);
  const visibleReports = useMemo(
    () => (category ? reports.filter((r) => r.category === category) : reports),
    [reports, category],
  );

  const geo = geoQuery.data;
  const index = useMemo(() => (geo ? buildIndex(geo.nodes) : null), [geo]);
  const boundaries = useMemo(() => (geo ? indexBoundaries(geo.boundaries) : null), [geo]);
  const { counts, unmapped } = useMemo(
    () => (index ? aggregate(visibleReports, index) : { counts: new Map<string, Counts>(), unmapped: 0 }),
    [index, visibleReports],
  );

  if (geoQuery.isError) {
    return (
      <section className="area-map">
        <h1>Dynamic Incident Map — Lusaka</h1>
        <p role="alert" className="area-map__error">
          Map boundaries could not be loaded. {geoQuery.error.message}. Run <code>npm run build:geo</code>{' '}
          and make sure the generated file is served.
        </p>
      </section>
    );
  }
  if (!geo || !index || !boundaries) {
    return (
      <section className="area-map">
        <h1>Dynamic Incident Map — Lusaka</h1>
        <p role="status">Loading map boundaries…</p>
      </section>
    );
  }

  // Derive focus from URL params (?district=&area=) so selection/zoom survives refresh
  const districts = index.childrenOf(index.root.id);
  const districtParam = searchParams.get('district');
  const areaParam = searchParams.get('area');

  const activeDistrict = districtParam
    ? (districts.find((d) => normaliseName(d.name) === normaliseName(districtParam)) ?? null)
    : null;
  const activeArea =
    activeDistrict && areaParam
      ? (index
          .childrenOf(activeDistrict.id)
          .find((a) => normaliseName(a.name) === normaliseName(areaParam)) ?? null)
      : null;

  const focus = activeArea ?? activeDistrict ?? index.root;
  const children = index.childrenOf(focus.id);
  const trail = pathTo(index, focus.id);

  // Dim sibling districts when focused inside a district or area
  const dimmedNodes = activeDistrict
    ? districts.filter((d) => d.id !== activeDistrict.id)
    : undefined;
  const provinceNode = activeDistrict ? index.root : undefined;

  const features = buildMapFeatures(children, boundaries, counts, { dimmedNodes, provinceNode });
  const heatFeatures = buildHeatFeatures(children, counts);

  const provinceBoundary = boundaries.get(index.root.id);
  const provinceBounds = provinceBoundary
    ? featureBounds({ type: 'FeatureCollection', features: [provinceBoundary] })
    : featureBounds(features);

  const focusPoly = focus.id !== index.root.id ? boundaries.get(focus.id) : undefined;
  const focusBounds = focusPoly
    ? featureBounds({ type: 'FeatureCollection', features: [focusPoly] })
    : featureBounds(buildMapFeatures(children, boundaries, counts));

  const hasApproximate = children.some((c) => !boundaries.has(c.id));

  // Until the officer picks something, preselect the busiest place in view.
  const busiest = [...children].sort(
    (a, b) => (counts.get(b.id)?.total ?? 0) - (counts.get(a.id)?.total ?? 0),
  )[0];
  const defaultId = busiest && (counts.get(busiest.id)?.total ?? 0) > 0 ? busiest.id : null;
  const selectedId =
    pickedId && children.some((c) => c.id === pickedId) ? pickedId : defaultId;
  const selected = selectedId ? (index.byId.get(selectedId) ?? null) : null;
  const selectedCounts = selected ? (counts.get(selected.id) ?? EMPTY_COUNTS) : EMPTY_COUNTS;
  const selectedHasChildren = selected ? index.childrenOf(selected.id).length > 0 : false;
  const selectedBusiestChild = selected ? busiestChild(selected.id, index, counts) : null;
  const plural = childrenLabel(children);

  const goTo = (id: string) => {
    const target = index.byId.get(id);
    if (!target) return;
    const nodeTrail = pathTo(index, target.id);
    const next = new URLSearchParams(searchParams);
    next.delete('district');
    next.delete('area');
    const dist = nodeTrail.find((n) => n.level === 'district');
    const area = nodeTrail.find((n) => n.level === 'area');
    if (dist) next.set('district', dist.name);
    if (area) next.set('area', area.name);
    setSearchParams(next, { replace: true });
    setPickedId(null);
  };

  return (
    <section className="area-map">
      <header className="area-map__header">
        <div>
          <h1>Dynamic Incident Map — Lusaka</h1>
          <p className="area-map__privacy">Exact GPS restricted · Area-level aggregation</p>
        </div>
        <p className="area-map__window">{`Window: Recent · ${visibleReports.length} Cases`}</p>
      </header>

      <div className="area-map__controls">
        <nav aria-label="Map location" className="area-map__crumbs">
          {trail.map((n, i) =>
            i === trail.length - 1 ? (
              <span key={n.id} aria-current="location">{n.name}</span>
            ) : (
              <button key={n.id} type="button" onClick={() => goTo(n.id)}>{n.name}</button>
            ),
          )}
        </nav>

        <div className="area-map__toolbar-right">
          <label className="area-map__district-picker">
            <span>District</span>
            <select
              aria-label="Select district"
              value={activeDistrict?.id ?? ''}
              onChange={(e) => goTo(e.target.value || index.root.id)}
            >
              <option value="">All Lusaka Province</option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>

          <div className="area-map__mode-toggle" role="group" aria-label="Map display mode">
            <button
              type="button"
              aria-pressed={mode === 'boundaries'}
              onClick={() => setMode('boundaries')}
            >
              Boundaries
            </button>
            <button
              type="button"
              aria-pressed={mode === 'heat'}
              onClick={() => setMode('heat')}
            >
              Heat
            </button>
          </div>
        </div>
      </div>

      <div className="area-map__filters" role="group" aria-label="Filter by category">
        <button type="button" aria-pressed={category === null} onClick={() => setCategory(null)}>
          All
        </button>
        {categories.map((c) => (
          <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}>
            {titleCase(c)}
          </button>
        ))}
      </div>

      <div className="area-map__body">
        <div
          className="area-map__map"
          role="region"
          aria-label={`Cartographic incident density map of ${focus.name} ${plural}`}
        >
          <Suspense fallback={<p role="status">Loading map…</p>}>
            <GeoMap
              features={features}
              heatFeatures={heatFeatures}
              mode={mode}
              selectedId={selectedId}
              maxBounds={provinceBounds}
              focusBounds={focusBounds}
              onSelect={setPickedId}
            />
          </Suspense>
          <ul className="area-map__legend" aria-label="Legend: reports per place">
            {DENSITY_STEPS.map((s) => (
              <li key={s.label}>
                <span className="area-map__legend-swatch" style={{ background: s.color }} aria-hidden="true" />{' '}
                {s.label}
              </li>
            ))}
            {hasApproximate && (
              <li>
                <span className="area-map__legend-bubble" aria-hidden="true" />{' '}
                approximate location, boundary not available
              </li>
            )}
          </ul>
        </div>

        <aside className="area-map__side">
          <h2>{children.length > 0 ? `Showing ${plural} in ${focus.name}` : focus.name}</h2>
          <ul className="area-map__list" aria-label={`${plural} in ${focus.name}`}>
            {children.map((n) => {
              const c = counts.get(n.id) ?? EMPTY_COUNTS;
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    aria-pressed={n.id === selectedId}
                    aria-label={`${n.name}, ${c.total} reports, ${c.fresh} new`}
                    onClick={() => setPickedId(n.id)}
                  >
                    <span>{n.name}</span>
                    <span>{c.total}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="area-map__inspector" aria-live="polite">
            {selected ? (
              <>
                <h3>{selected.name}</h3>
                <p>
                  {LEVEL_LABEL[selected.level]} · {selectedCounts.total} reports · {selectedCounts.fresh} new
                </p>

                {selectedBusiestChild && (
                  <p>
                    Busiest sub-area: <strong>{selectedBusiestChild.node.name}</strong> ({selectedBusiestChild.total}{' '}
                    {selectedBusiestChild.total === 1 ? 'report' : 'reports'})
                  </p>
                )}

                {Object.keys(selectedCounts.categories).length > 0 && (
                  <div>
                    <h4>By category</h4>
                    <ul>
                      {Object.entries(selectedCounts.categories).map(([k, v]) => (
                        <li key={k}>{titleCase(k)}: {v}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {Object.keys(selectedCounts.statuses).length > 0 && (
                  <div>
                    <h4>By status</h4>
                    <ul>
                      {Object.entries(selectedCounts.statuses).map(([k, v]) => (
                        <li key={k}>
                          {statusLabels[k as keyof typeof statusLabels] ?? titleCase(k)}: {v}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="area-map__actions">
                  {selectedHasChildren && (
                    <button type="button" onClick={() => goTo(selected.id)}>
                      {`Drill into ${selected.name}`}
                    </button>
                  )}
                  {(selected.level === 'area' || selected.level === 'community') && (
                    <button
                      type="button"
                      className={selectedHasChildren ? 'area-map__btn-secondary' : undefined}
                      onClick={() => {
                        const areaValue = encodeURIComponent(selected.areaCode ?? selected.name);
                        const catParam = category ? `&category=${encodeURIComponent(category)}` : '';
                        navigate(`/inbox?area=${areaValue}${catParam}`);
                      }}
                    >
                      {`Filter Inbox by ${selected.name}`}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <p>
                {children.length > 0
                  ? 'No reports in this view yet. Select a place to inspect it.'
                  : 'Nothing further to drill into.'}
              </p>
            )}
          </div>

          {unmapped > 0 && (
            <p className="area-map__note">
              {unmapped} {unmapped === 1 ? 'report' : 'reports'} could not be matched to a boundary
              and {unmapped === 1 ? 'is' : 'are'} not shown on the map.
            </p>
          )}
        </aside>
      </div>

      {geo.sources && <footer className="area-map__sources">Boundaries: {geo.sources.join(' · ')}</footer>}
    </section>
  );
}
