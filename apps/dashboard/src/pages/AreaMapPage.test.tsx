// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { OfficerReport } from '@reportsafe/api-client';
import AreaMapPage from './AreaMapPage';
import { officerClient } from '../lib/api';
import * as geoData from '../features/area-map/geo-data';
import type { GeoHierarchy } from '../features/area-map/geo-types';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

// WebGL does not exist in jsdom; GeoMap has its own test with a fake MapLibre.
vi.mock('../features/area-map/GeoMap', () => ({
  default: () => null,
  DENSITY_STEPS: [{ min: 0, color: '#e2e8f0', label: '0' }],
}));

const mockReports: OfficerReport[] = [
  { id: 'rep-1', publicReference: 'RS-001', category: 'theft', description: 'Phone snatched near market', status: 'new', areaCode: 'Matero', stationId: 'LSK-01', createdAt: '2026-11-28T06:00:00Z', updatedAt: '2026-11-28T06:00:00Z' },
  { id: 'rep-2', publicReference: 'RS-002', category: 'assault', description: 'Altercation reported', status: 'in_progress', areaCode: 'Matero', stationId: 'LSK-01', createdAt: '2026-11-28T05:00:00Z', updatedAt: '2026-11-28T05:30:00Z' },
  { id: 'rep-3', publicReference: 'RS-003', category: 'drugs', description: 'Suspicious activity', status: 'new', areaCode: 'Woodlands', stationId: 'LSK-01', createdAt: '2026-11-28T04:00:00Z', updatedAt: '2026-11-28T04:00:00Z' },
];

// Test-only hierarchy. Geometry is synthetic and does not describe real boundaries.
const square = (x: number, y: number) => ({
  type: 'Polygon' as const,
  coordinates: [[[x, y], [x + 0.05, y], [x + 0.05, y + 0.05], [x, y + 0.05], [x, y]]],
});
const fixture: GeoHierarchy = {
  sources: ['Test fixture'],
  nodes: [
    { id: 'p', name: 'Lusaka Province', level: 'province', parentId: null, centroid: [28.3, -15.4] },
    { id: 'd-lusaka', name: 'Lusaka', level: 'district', parentId: 'p', centroid: [28.28, -15.41] },
    { id: 'd-kafue', name: 'Kafue', level: 'district', parentId: 'p', centroid: [28.18, -15.77] },
    { id: 'd-chongwe', name: 'Chongwe', level: 'district', parentId: 'p', centroid: [28.68, -15.33] },
    { id: 'a-matero', name: 'Matero', level: 'area', parentId: 'd-lusaka', centroid: [28.25, -15.38] },
    { id: 'a-woodlands', name: 'Woodlands', level: 'area', parentId: 'd-lusaka', centroid: [28.3, -15.43] },
    { id: 'c-block-a', name: 'Block A (test)', level: 'community', parentId: 'a-matero', centroid: [28.25, -15.37] },
  ],
  boundaries: {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: { id: 'd-lusaka' }, geometry: square(28.2, -15.45) },
      { type: 'Feature', properties: { id: 'd-kafue' }, geometry: square(28.1, -15.8) },
      { type: 'Feature', properties: { id: 'd-chongwe' }, geometry: square(28.6, -15.4) },
    ],
  },
};

describe('AreaMapPage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    vi.restoreAllMocks();
    mockNavigate.mockReset();
    vi.spyOn(officerClient, 'listReports').mockResolvedValue({ reports: mockReports });
    vi.spyOn(geoData, 'loadGeoHierarchy').mockResolvedValue(fixture);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  async function renderAndSettle(initialEntries: string[] = ['/map']) {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await act(async () => {
      root.render(
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={initialEntries}>
            <AreaMapPage />
          </MemoryRouter>
        </QueryClientProvider>,
      );
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  const button = (text: string) =>
    Array.from(container.querySelectorAll('button')).find((b) => b.textContent?.trim() === text);
  const click = (el: Element | undefined | null) =>
    act(async () => {
      el!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

  it('starts at province level with districts, privacy notice and the busiest district preselected', async () => {
    await renderAndSettle();

    expect(container.textContent).toContain('Dynamic Incident Map — Lusaka');
    expect(container.textContent).toContain('Exact GPS restricted · Area-level aggregation');
    expect(container.textContent).toContain('Window: Recent · 3 Cases');
    expect(
      container.querySelector('[aria-label="Cartographic incident density map of Lusaka Province districts"]'),
    ).toBeTruthy();
    expect(container.querySelector('[aria-label="Lusaka, 3 reports, 2 new"]')).toBeTruthy();
    expect(container.querySelector('[aria-label="Kafue, 0 reports, 0 new"]')).toBeTruthy();
    expect(container.textContent).toContain('Drill into Lusaka');
    expect(container.textContent).not.toContain('Filter Inbox by');
    expect(container.textContent).toContain('Boundaries: Test fixture');
  });

  it('filters incidents by category and updates counts', async () => {
    await renderAndSettle();

    const drugs = button('Drugs');
    expect(drugs).toBeTruthy();
    await click(drugs);

    expect(drugs!.getAttribute('aria-pressed')).toBe('true');
    expect(container.textContent).toContain('Window: Recent · 1 Cases');
    expect(container.querySelector('[aria-label="Lusaka, 1 reports, 1 new"]')).toBeTruthy();
  });

  it('drills province → district → area, then filters the inbox', async () => {
    await renderAndSettle();

    await click(button('Drill into Lusaka'));
    expect(
      container.querySelector('[aria-label="Cartographic incident density map of Lusaka areas"]'),
    ).toBeTruthy();

    const woodlands = container.querySelector('[aria-label*="Woodlands, 1 reports, 1 new"]');
    expect(woodlands).toBeTruthy();
    await click(woodlands);

    const cta = button('Filter Inbox by Woodlands');
    expect(cta).toBeTruthy();
    await click(cta);
    expect(mockNavigate).toHaveBeenCalledWith('/inbox?area=Woodlands');
  });

  it('reaches community level and navigates back up via the breadcrumb', async () => {
    await renderAndSettle();

    await click(button('Drill into Lusaka'));
    await click(container.querySelector('[aria-label*="Matero, 2 reports, 1 new"]'));
    await click(button('Drill into Matero'));

    expect(container.querySelector('[aria-label="Block A (test), 0 reports, 0 new"]')).toBeTruthy();
    await click(container.querySelector('[aria-label*="Block A (test)"]'));
    await click(button('Filter Inbox by Block A (test)'));
    expect(mockNavigate).toHaveBeenCalledWith('/inbox?area=Block%20A%20(test)');

    await click(button('Lusaka Province'));
    expect(
      container.querySelector('[aria-label="Cartographic incident density map of Lusaka Province districts"]'),
    ).toBeTruthy();
  });

  it('flags reports whose area matches no boundary', async () => {
    vi.spyOn(officerClient, 'listReports').mockResolvedValue({
      reports: [...mockReports, { ...mockReports[0], id: 'rep-4', areaCode: 'Nowhere' }],
    });
    await renderAndSettle();
    expect(container.textContent).toContain('1 report could not be matched to a boundary');
    expect(container.textContent).toContain('Window: Recent · 4 Cases');
  });

  it('explains how to fix missing boundary data', async () => {
    vi.spyOn(geoData, 'loadGeoHierarchy').mockRejectedValue(new Error('Boundary data not found (HTTP 404)'));
    await renderAndSettle();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('npm run build:geo');
  });

  it('supports district dropdown, heat toggle, status breakdown, busiest sub-area, and URL param restore', async () => {
    await renderAndSettle();

    // Busiest sub-area and status breakdown appear in the inspector
    expect(container.textContent).toContain('Busiest sub-area: Matero (2 reports)');
    expect(container.textContent).toContain('By status');
    expect(container.textContent).toContain('New: 2');
    expect(container.textContent).toContain('In review: 1');

    // Mode toggle between Boundaries and Heat
    const heatBtn = button('Heat');
    expect(heatBtn?.getAttribute('aria-pressed')).toBe('false');
    await click(heatBtn);
    expect(heatBtn?.getAttribute('aria-pressed')).toBe('true');

    // District dropdown drills into Lusaka and shows approximate location legend for point-only areas
    const select = container.querySelector('select[aria-label="Select district"]') as HTMLSelectElement;
    expect(select).toBeTruthy();
    await act(async () => {
      select.value = 'd-lusaka';
      select.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(
      container.querySelector('[aria-label="Cartographic incident density map of Lusaka areas"]'),
    ).toBeTruthy();
    expect(container.textContent).toContain('approximate location, boundary not available');

    // Restoring directly from URL params (?district=Lusaka&area=Matero) opens community level
    await act(async () => root.unmount());
    root = createRoot(container);
    await renderAndSettle(['/map?district=Lusaka&area=Matero']);
    expect(
      container.querySelector('[aria-label="Cartographic incident density map of Matero communities"]'),
    ).toBeTruthy();
  });
});
