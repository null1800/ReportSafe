import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { categoryLabels } from '@reportsafe/ui-tokens';
import type { OfficerReport, ReportCategory } from '@reportsafe/api-client';
import type { ReportStatus } from '@reportsafe/ui-tokens';
import { officerClient, getCurrentOfficer } from '../lib/api';
import StatusChip from '../components/StatusChip';
import PageHeader from '../components/PageHeader';
import MetricCard from '../components/MetricCard';

const STATUS_FILTERS: { value: string; label: string }[] = [
  { value: 'all', label: 'All Cases' },
  { value: 'new', label: 'Needs Triage' },
  { value: 'in_progress', label: 'In Review' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' },
];

const CATEGORY_FILTERS: { value: string; label: string }[] = [
  { value: 'all', label: 'All Categories' },
  ...Object.entries(categoryLabels).map(([k, v]) => ({ value: k, label: v })),
];

function relativeTime(date: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(date)) / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d ago` : new Date(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export default function InboxPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentOfficer = getCurrentOfficer();

  // Read initial filter from URL parameters
  const initialStatus = searchParams.get('status') ?? 'all';
  const initialArea = searchParams.get('area') ?? '';

  const [selectedStatus, setSelectedStatus] = useState<string>(initialStatus);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStationId, setSelectedStationId] = useState('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [areaFilter, setAreaFilter] = useState(initialArea);
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(20);
  const [sortNewestFirst, setSortNewestFirst] = useState(true);

  // Sync state if URL query params change externally
  useEffect(() => {
    const urlStatus = searchParams.get('status');
    if (urlStatus && urlStatus !== selectedStatus) {
      setSelectedStatus(urlStatus);
    }
    const urlArea = searchParams.get('area');
    if (urlArea !== null && urlArea !== areaFilter) {
      setAreaFilter(urlArea);
    }
  }, [searchParams]);

  // Dual-speed silent background polling
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['officer-reports', selectedStatus, selectedCategory, selectedStationId, offset, limit],
    queryFn: async () => {
      return await officerClient.listReports({
        status: selectedStatus === 'all' ? undefined : (selectedStatus as ReportStatus),
        category: selectedCategory === 'all' ? undefined : (selectedCategory as ReportCategory),
        stationId: selectedStationId.trim() || undefined,
        limit,
        offset,
      });
    },
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const { data: summaryData } = useQuery({
    queryKey: ['officer-report-summary'],
    queryFn: () => officerClient.listReports({ limit: 100 }),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const allReports = summaryData?.reports ?? [];
  const reports = (data?.reports ?? [])
    .filter((r: OfficerReport) => {
      if (areaFilter && (r.areaCode ?? '').toLowerCase() !== areaFilter.toLowerCase()) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        r.publicReference.toLowerCase().includes(q) ||
        (r.areaCode?.toLowerCase().includes(q) ?? false) ||
        r.category.toLowerCase().includes(q)
      );
    })
    .sort((a, b) =>
      sortNewestFirst
        ? Date.parse(b.createdAt) - Date.parse(a.createdAt)
        : Date.parse(a.createdAt) - Date.parse(b.createdAt)
    );

  const kpis = useMemo(() => {
    const resolved30d = allReports.filter(
      (r: OfficerReport) => r.status === 'resolved' && Date.now() - Date.parse(r.updatedAt) <= 30 * 86400000
    ).length;
    const triageCount = allReports.filter((r: OfficerReport) => r.status === 'new').length;

    return [
      {
        label: 'Active incidents',
        count: allReports.filter((r: OfficerReport) => r.status === 'new' || r.status === 'in_progress').length,
        statusKey: 'all',
        description: 'Open reports in the current window',
        tone: 'blue' as const,
        icon: '▣',
      },
      {
        label: 'Needs triage',
        count: triageCount,
        statusKey: 'new',
        description: triageCount > 0 ? 'Requires officer first review' : 'All incoming reports triaged',
        tone: 'amber' as const,
        icon: '!',
        urgent: triageCount > 0,
      },
      {
        label: 'In review',
        count: allReports.filter((r: OfficerReport) => r.status === 'in_progress').length,
        statusKey: 'in_progress',
        description: 'Under active investigation',
        tone: 'violet' as const,
        icon: '⌕',
      },
      {
        label: 'Resolved · 30 days',
        count: resolved30d,
        statusKey: 'resolved',
        description: 'Updated within the last 30 days',
        tone: 'green' as const,
        icon: '✓',
      },
    ];
  }, [allReports]);

  const statusCounts = useMemo(
    () =>
      Object.fromEntries(
        ['all', 'new', 'in_progress', 'resolved', 'rejected'].map((status) => [
          status,
          status === 'all'
            ? allReports.length
            : allReports.filter((r: OfficerReport) => r.status === status).length,
        ])
      ),
    [allReports]
  );

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedStatus('all');
    setSelectedCategory('all');
    setSelectedStationId('');
    setAreaFilter('');
    setSearchParams({});
    setOffset(0);
  };

  const handleStatusFilter = (val: string) => {
    setSelectedStatus(val);
    setOffset(0);
    if (val === 'all') {
      searchParams.delete('status');
      setSearchParams(searchParams);
    } else {
      searchParams.set('status', val);
      setSearchParams(searchParams);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Operations / Case intake"
        title="Case Management Inbox"
        description={`Triage and investigate incoming citizen incident reports within ${
          currentOfficer.station || 'your assigned'
        } station boundary.`}
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-1)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] shadow-2xs hover:bg-[var(--surface-2)] transition-colors disabled:opacity-50"
            >
              <svg
                className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin text-[var(--brand)]' : 'text-[var(--text-muted)]'}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              {isFetching ? 'Refreshing...' : 'Refresh'}
            </button>

            <button
              onClick={() => navigate('/map')}
              className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-1)] px-3.5 py-1.5 text-xs font-bold text-[var(--brand)] shadow-2xs hover:bg-[var(--surface-2)] transition-colors"
            >
              <span aria-hidden="true">⌖</span>
              View District Map
            </button>
          </div>
        }
      />

      {/* KPI Metric Strip with Interactive Status Filtering */}
      <section aria-label="Case volume summary" className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {kpis.map((item) => (
          <div
            key={item.label}
            onClick={() => handleStatusFilter(item.statusKey)}
            className="cursor-pointer"
          >
            <MetricCard
              label={item.label}
              value={item.count}
              description={item.description}
              tone={item.tone}
              icon={item.icon}
              urgent={item.urgent}
              loading={isLoading && !summaryData}
            />
          </div>
        ))}
      </section>

      {/* Error Banner */}
      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50/70 dark:border-red-900/50 dark:bg-red-950/20 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-red-800 dark:text-red-300"
        >
          <div>
            <p className="text-xs font-bold">Failed to load reports from server</p>
            <p className="text-[11px] opacity-80">
              {error instanceof Error ? error.message : 'Could not retrieve case reports. The API may be unavailable.'}
            </p>
          </div>
          <button
            onClick={() => refetch()}
            className="text-xs font-semibold px-3 py-1.5 bg-red-700 dark:bg-red-600 text-white rounded-lg hover:bg-red-800 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface-1)] p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(220px,1.3fr)_minmax(180px,.8fr)_minmax(180px,.8fr)_auto] md:items-end">
          {/* Search by reference or area */}
          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">
              Search Reference or Area
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="e.g. RS-7K4M or Matero"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-1)] px-3 py-2 pr-9 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-1.5 py-0.5 text-xs text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">Category</label>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setOffset(0);
              }}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-1)] px-3 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]"
            >
              {CATEGORY_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[var(--text-secondary)]">Station ID</label>
            <input
              type="text"
              placeholder="Optional station UUID"
              value={selectedStationId}
              onChange={(e) => {
                setSelectedStationId(e.target.value);
                setOffset(0);
              }}
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-1)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]"
            />
          </div>

          <button
            type="button"
            onClick={() => refetch()}
            className="min-h-[38px] rounded-lg border border-[var(--border)] bg-[var(--surface-1)] px-3 py-2 text-xs font-bold text-[var(--brand)] hover:bg-[var(--surface-2)] transition-colors"
          >
            Apply Filters
          </button>
        </div>

        {(areaFilter || searchQuery || selectedCategory !== 'all' || selectedStationId) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)]/60 pt-3 text-xs text-[var(--text-secondary)]">
            <span>{areaFilter ? `Area filter: ${areaFilter}` : 'Filtered results active'}</span>
            <button onClick={resetFilters} className="font-semibold text-[var(--brand)] hover:underline">
              Reset all filters
            </button>
          </div>
        )}
      </div>

      {/* Status Filter Tabs with Counts */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by status">
        {STATUS_FILTERS.map((filter) => {
          const isActive = selectedStatus === filter.value;
          return (
            <button
              key={filter.value}
              aria-pressed={isActive}
              onClick={() => handleStatusFilter(filter.value)}
              className={`inline-flex min-h-[34px] items-center gap-2 rounded-full px-3 py-1 text-xs font-bold transition-all ${
                isActive
                  ? 'bg-[var(--brand)] text-white shadow-xs'
                  : 'border border-[var(--border)] bg-[var(--surface-1)] text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{filter.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] tabular-nums font-mono ${
                  isActive ? 'bg-white/20 text-white' : 'bg-[var(--surface-2)] text-[var(--text-muted)]'
                }`}
              >
                {statusCounts[filter.value] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {/* Case Intake Container: Desktop Table + Mobile Card Modes */}
      <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-1)] shadow-xs">
        {isLoading && !data ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-[var(--surface-2)]" />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="p-12 text-center text-[var(--text-secondary)] space-y-3">
            <p className="font-bold text-sm text-[var(--text-primary)]">No reports match these criteria.</p>
            <p className="text-xs text-[var(--text-muted)]">
              Try relaxing your status or search filters to see other cases.
            </p>
            <button
              onClick={resetFilters}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-1)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)] hover:bg-[var(--surface-2)]"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table (>= 768px / md) */}
            <div className="hidden md:block overflow-x-auto dashboard-scrollbar">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border)] bg-[var(--surface-2)]/40 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  <tr>
                    <th className="px-4 py-3">Reference ID</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Area</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setSortNewestFirst((v) => !v)}
                        className="inline-flex items-center gap-1 font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        Reported <span aria-hidden="true">{sortNewestFirst ? '↓' : '↑'}</span>
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]/40">
                  {reports.map((r: OfficerReport) => (
                    <tr
                      key={r.id}
                      onClick={() => navigate(`/reports/${r.id}`)}
                      className="cursor-pointer hover:bg-[var(--surface-2)]/50 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-[var(--brand)]">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/reports/${r.id}`);
                          }}
                          className="hover:underline"
                        >
                          {r.publicReference}
                        </button>
                      </td>
                      <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                        {categoryLabels[r.category] ?? r.category}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-secondary)]">
                        <span className="inline-flex items-center gap-1">
                          <span aria-hidden="true" className="text-[var(--text-muted)]">⌖</span>
                          {r.areaCode ?? 'Unspecified'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusChip status={r.status} />
                      </td>
                      <td
                        title={new Date(r.createdAt).toLocaleString('en-GB')}
                        className="px-4 py-3 text-[11px] tabular-nums text-[var(--text-muted)]"
                      >
                        {relativeTime(r.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/reports/${r.id}`);
                          }}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--brand)] hover:underline"
                        >
                          Inspect <span aria-hidden="true">→</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List (< 768px / md) - No horizontal scroll required */}
            <div className="divide-y divide-[var(--border)]/40 md:hidden">
              {reports.map((r: OfficerReport) => (
                <div
                  key={r.id}
                  onClick={() => navigate(`/reports/${r.id}`)}
                  className="p-3.5 hover:bg-[var(--surface-2)]/40 active:bg-[var(--surface-2)] transition-colors cursor-pointer space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[var(--brand)]">
                      {r.publicReference}
                    </span>
                    <StatusChip status={r.status} size="sm" />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-primary)]">
                      {categoryLabels[r.category] ?? r.category}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                      {relativeTime(r.createdAt)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] pt-1 border-t border-[var(--border)]/30">
                    <span className="inline-flex items-center gap-1">
                      <span aria-hidden="true" className="text-[var(--text-muted)]">⌖</span>
                      {r.areaCode ?? 'Unspecified'}
                    </span>
                    <span className="font-bold text-[var(--brand)] flex items-center gap-1">
                      Inspect Details →
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* Pagination & Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface-2)]/30 px-4 py-3 text-xs text-[var(--text-secondary)]">
          <div className="flex flex-wrap items-center gap-4">
            <span>
              Showing {reports.length ? offset + 1 : 0}–{offset + reports.length} reports
            </span>
            <label className="flex items-center gap-1.5 text-[11px]">
              Rows:
              <select
                value={limit}
                onChange={(e) => {
                  setLimit(Number(e.target.value));
                  setOffset(0);
                }}
                className="rounded border border-[var(--border)] bg-[var(--surface-1)] px-2 py-1 text-xs text-[var(--text-primary)]"
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>
            <span>Page {Math.floor(offset / limit) + 1}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={offset === 0 || isLoading}
              onClick={() => setOffset((val) => Math.max(0, val - limit))}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-1)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--surface-2)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={(data?.reports.length ?? 0) < limit || isLoading}
              onClick={() => setOffset((val) => val + limit)}
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-1)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--surface-2)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
