import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { categoryLabels, lusakaAreas } from '@reportsafe/ui-tokens';
import type { OfficerReport } from '@reportsafe/api-client';
import { officerClient } from '../lib/api';
import PageHeader from '../components/PageHeader';

const areaPolygons = [
  { points: '24,28 212,20 222,116 44,138', x: 119, y: 75 },
  { points: '218,20 418,28 406,134 225,116', x: 316, y: 73 },
  { points: '424,31 610,43 594,150 410,135', x: 510, y: 83 },
  { points: '44,145 224,122 237,234 58,255', x: 140, y: 186 },
  { points: '230,123 405,141 420,252 242,235', x: 323, y: 188 },
  { points: '412,142 588,156 570,273 425,255', x: 500, y: 204 },
  { points: '64,264 240,242 273,343 96,350', x: 169, y: 300 },
  { points: '247,244 418,261 446,348 280,344', x: 345, y: 298 },
  { points: '426,260 567,280 550,350 452,346', x: 500, y: 304 },
];

export default function AreaMapPage() {
  const navigate = useNavigate();
  const [selectedArea, setSelectedArea] = useState<string>(lusakaAreas[0]);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['officer-area-map'],
    queryFn: () => officerClient.listReports({ limit: 100 }),
  });

  const areas = useMemo(() => lusakaAreas.map((name) => {
    const cases = (data?.reports ?? []).filter((report: OfficerReport) => report.areaCode?.toLowerCase() === name.toLowerCase());
    const categories = cases.reduce<Record<string, number>>((counts, report) => {
      counts[report.category] = (counts[report.category] ?? 0) + 1;
      return counts;
    }, {});
    const topCategories = Object.entries(categories).sort((a, b) => b[1] - a[1]).slice(0, 3);
    return {
      name,
      cases,
      categories,
      topCategories,
      newCount: cases.filter((report) => report.status === 'new').length,
      inReviewCount: cases.filter((report) => report.status === 'in_progress').length,
      activeCount: cases.filter((report) => report.status === 'new' || report.status === 'in_progress').length,
    };
  }), [data]);
  const selected = areas.find((area) => area.name === selectedArea) ?? areas[0];
  const totalCases = data?.reports.length ?? 0;
  const maxCategoryCount = Math.max(1, ...(selected?.topCategories.map(([, count]) => count) ?? []));
  const goToInbox = (area: string) => navigate(`/inbox?area=${encodeURIComponent(area)}`);

  return <div className="flex flex-col gap-6">
    <PageHeader
      eyebrow="Operations / District view"
      title="Incident Map"
      description="Live caseloads aggregated by Lusaka policing area from station report records."
      actions={<div className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-900"><svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z"/><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6"/></svg><span>Area-level aggregation</span></div>}
    />

    {isError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900"><span>Could not load live area report data.</span><button onClick={() => refetch()} className="font-bold underline">Retry</button></div>}

    <section className="grid items-stretch gap-4 lg:grid-cols-12" aria-label="Interactive area map and selected area details">
      <div className="flex flex-col gap-4 rounded-lg border border-[#C4C6CF] bg-white p-4 sm:p-5 lg:col-span-7">
        <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-bold">Lusaka Policing Areas</h2><p className="mt-1 text-xs text-[#44474E]">Choose an area to inspect its report distribution.</p></div><span className="shrink-0 rounded bg-[#F4F3F7] px-2.5 py-1.5 font-mono text-[10px] text-[#44474E]">{isLoading ? 'Loading…' : `${totalCases} recent reports`}</span></div>
        <div className="rounded-lg border border-[#C4C6CF] bg-[#F4F3F7] p-2 sm:p-3">
          {isLoading ? <div className="h-64 animate-pulse rounded bg-[#E9E7EB] sm:h-[360px]"/> : <svg viewBox="0 0 640 380" className="h-auto w-full" role="group" aria-label="Schematic, interactive diagram of Lusaka areas. Not to scale.">
            {areas.map((area, index) => {
              const polygon = areaPolygons[index];
              const active = selectedArea === area.name;
              const fill = active ? '#1B365D' : area.newCount > 0 ? '#FFE0B2' : area.cases.length > 0 ? '#D7E0F5' : '#E9E7EB';
              const labelColor = active ? '#FFFFFF' : '#1A1B1E';
              return <g key={area.name} role="button" tabIndex={0} aria-label={`${area.name}, ${area.cases.length} reports, ${area.newCount} new`} aria-pressed={active} onClick={() => setSelectedArea(area.name)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setSelectedArea(area.name); } }} className="cursor-pointer outline-none">
                <polygon points={polygon.points} fill={fill} stroke={active ? '#002046' : '#74777F'} strokeWidth={active ? 3 : 1.5} className="transition-colors hover:brightness-95"/>
                <text x={polygon.x} y={polygon.y} textAnchor="middle" fill={labelColor} fontFamily="Arial, sans-serif" fontSize={area.name.length > 12 ? 12 : 14} fontWeight="700" pointerEvents="none">{area.name}</text>
                <text x={polygon.x} y={polygon.y + 20} textAnchor="middle" fill={labelColor} fontFamily="monospace" fontSize="11" pointerEvents="none">{area.cases.length} reports</text>
              </g>;
            })}
          </svg>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#44474E]"><span className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm border border-[#74777F] bg-[#E9E7EB]"/>No new reports <span className="ml-2 h-3 w-3 rounded-sm bg-[#FFE0B2]"/>Includes new reports</span><span className="font-semibold">Schematic area view · not to scale</span></div>
      </div>

      <aside className="flex flex-col justify-between gap-5 rounded-lg border border-[#C4C6CF] bg-white p-5 lg:col-span-5">
        {selected ? <>
          <div className="flex flex-col gap-5">
            <div className="flex items-start justify-between gap-2 border-b border-[#C4C6CF] pb-3"><div><span className="text-[10px] font-bold uppercase tracking-wide text-[#44474E]">Selected policing area</span><h2 className="mt-1 text-xl font-bold">{selected.name}</h2></div><span className="rounded-full bg-[#FFE0B2] px-2.5 py-1 text-xs font-bold tabular-nums text-[#4A2500]">{selected.newCount} New</span></div>
            <div className="grid grid-cols-2 gap-3"><div className="rounded border border-[#C4C6CF] bg-[#F4F3F7] p-3"><span className="text-[10px] font-bold uppercase tracking-wide text-[#44474E]">Active cases</span><p className="mt-1 text-2xl font-bold tabular-nums">{selected.activeCount}</p></div><div className="rounded border border-[#C4C6CF] bg-[#F4F3F7] p-3"><span className="text-[10px] font-bold uppercase tracking-wide text-[#44474E]">In review</span><p className="mt-1 text-2xl font-bold tabular-nums">{selected.inReviewCount}</p></div></div>
            <div><h3 className="mb-3 text-sm font-bold">Category distribution</h3>{selected.topCategories.length ? <div className="space-y-3">{selected.topCategories.map(([category, count], index) => <div key={category}><div className="mb-1 flex justify-between gap-2 text-xs"><span>{categoryLabels[category as keyof typeof categoryLabels] ?? category}</span><span className="font-mono tabular-nums">{count} ({Math.round(count / Math.max(1, selected.cases.length) * 100)}%)</span></div><div className="h-2 overflow-hidden rounded-full bg-[#E9E7EB]"><div className={`h-full rounded-full ${index === 0 ? 'bg-[#002046]' : index === 1 ? 'bg-[#0B57D0]' : 'bg-[#8C4A00]'}`} style={{ width: `${count / maxCategoryCount * 100}%` }}/></div></div>)}</div> : <p className="text-sm text-[#44474E]">No reports are recorded for this area in the current result set.</p>}</div>
          </div>
          <button onClick={() => goToInbox(selected.name)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded bg-[#002046] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#1B365D]">Filter Inbox by {selected.name}<span aria-hidden="true">→</span></button>
        </> : <p className="text-sm text-[#44474E]">Select an area to view report distribution.</p>}
      </aside>
    </section>

    <section aria-label="District caseload summary" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2"><div><h2 className="text-lg font-bold">All Lusaka Areas</h2><p className="mt-1 text-xs text-[#44474E]">Live caseload summary from the recent report window.</p></div><button onClick={() => refetch()} className="min-h-10 rounded border border-[#C4C6CF] bg-white px-3 py-2 text-xs font-bold text-[#002046] hover:bg-[#F4F3F7]">Refresh data</button></div>
      <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">{areas.map((area) => <article key={area.name} className="flex h-full flex-col justify-between gap-4 rounded-lg border border-[#C4C6CF] bg-white p-5">
        <div className="flex flex-col gap-3"><header className="flex items-center justify-between gap-3"><div><h3 className="text-lg font-bold">{area.name}</h3><p className="mt-1 text-xs text-[#44474E]">{area.activeCount} active · {area.cases.length} total reports</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${area.newCount ? 'bg-[#FFE0B2] text-[#4A2500]' : 'bg-[#D3F2D8] text-[#0A3817]'}`}>{area.newCount} New</span></header><p className="text-sm text-[#44474E]">{area.topCategories.length ? area.topCategories.map(([category, count]) => `${categoryLabels[category as keyof typeof categoryLabels] ?? category} (${count})`).join(' · ') : 'No reports in this area yet.'}</p></div>
        <footer className="flex justify-end border-t border-[#C4C6CF] pt-3"><button onClick={() => goToInbox(area.name)} className="inline-flex items-center gap-1 text-sm font-bold text-[#002046] hover:underline">Filter Inbox by Area<span aria-hidden="true">→</span></button></footer>
      </article>)}</div>
    </section>
    <p className="text-[11px] text-[#44474E]">Counts are aggregated from up to the 100 most recent reports returned by the service. The diagram is schematic and does not show exact locations or official area boundaries.</p>
  </div>;
}
