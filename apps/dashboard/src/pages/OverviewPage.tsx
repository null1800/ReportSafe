import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import type { OfficerReport } from '@reportsafe/api-client';
import { officerClient, getCurrentOfficer } from '../lib/api';
import PageHeader from '../components/PageHeader';
import MetricCard from '../components/MetricCard';
import DashboardPageSkeleton from '../components/DashboardPageSkeleton';
import WeeklyActivityChart from '../components/WeeklyActivityChart';
import StationReadinessChecklist from '../components/StationReadinessChecklist';
import RecentActivityTable from '../components/RecentActivityTable';

export default function OverviewPage() {
  const navigate = useNavigate();
  const currentOfficer = getCurrentOfficer();

  // Dual-speed silent background fetching with 30s interval and window focus sync
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['officer-reports-overview'],
    queryFn: () => officerClient.listReports({ limit: 100 }),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  const reports: OfficerReport[] = useMemo(() => data?.reports ?? [], [data?.reports]);

  // Derived KPI metrics
  const { activeCount, needsTriageCount, inProgressCount, resolved30dCount } = useMemo(() => {
    let active = 0;
    let triage = 0;
    let inProgress = 0;
    let resolved30d = 0;
    const thirtyDaysAgo = Date.now() - 30 * 86400000;

    for (const r of reports) {
      if (r.status === 'new' || r.status === 'in_progress') active++;
      if (r.status === 'new') triage++;
      if (r.status === 'in_progress') inProgress++;
      if (r.status === 'resolved' && Date.parse(r.updatedAt) >= thirtyDaysAgo) resolved30d++;
    }

    return {
      activeCount: active,
      needsTriageCount: triage,
      inProgressCount: inProgress,
      resolved30dCount: resolved30d,
    };
  }, [reports]);

  if (isLoading && !data) {
    return <DashboardPageSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        eyebrow="OPERATIONS / COMMAND OVERVIEW"
        title="Operations Overview"
        description={`Real-time district reporting and case intake for ${
          currentOfficer.station || 'Lusaka Central Command'
        }.`}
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
              type="button"
              onClick={() => navigate('/inbox')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-[var(--brand-hover)] transition-colors"
            >
              <span>Case Inbox</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        }
      />

      {/* Network / API Error banner */}
      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-red-300 bg-red-50/70 dark:border-red-900/50 dark:bg-red-950/20 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-red-800 dark:text-red-300"
        >
          <div>
            <p className="text-xs font-bold">Unable to connect to telemetry service</p>
            <p className="text-[11px] opacity-80">
              {error instanceof Error ? error.message : 'Retaining cached telemetry metrics.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => refetch()}
            className="rounded-lg bg-red-700 dark:bg-red-600 px-3 py-1 text-xs font-bold text-white hover:bg-red-800"
          >
            Retry Connection
          </button>
        </div>
      )}

      {/* 4-KPI Metric Strip */}
      <section aria-label="District Case KPI Strip" className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <MetricCard
          label="Active Incidents"
          value={activeCount}
          description="Open cases in station boundary"
          tone="blue"
          icon="▣"
          to="/inbox"
          badge="Live"
        />

        <MetricCard
          label="Needs Triage"
          value={needsTriageCount}
          description={needsTriageCount > 0 ? 'Requires officer first review' : 'All reports triaged'}
          tone="amber"
          icon="!"
          urgent={needsTriageCount > 0}
          to="/inbox?status=new"
          badge={needsTriageCount > 0 ? 'Actionable' : undefined}
        />

        <MetricCard
          label="Under Review"
          value={inProgressCount}
          description="Active officer investigations"
          tone="violet"
          icon="⌕"
          to="/inbox?status=in_progress"
        />

        <MetricCard
          label="Resolved Cases"
          value={resolved30dCount}
          description="Closed within past 30 days"
          tone="green"
          icon="✓"
          to="/inbox?status=resolved"
        />
      </section>

      {/* Middle Grid: CSS Flexbox Chart + Station Readiness Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <WeeklyActivityChart reports={reports} />
        </div>

        <div>
          <StationReadinessChecklist
            officer={currentOfficer}
            pendingTriageCount={needsTriageCount}
            openCasesCount={activeCount}
          />
        </div>
      </div>

      {/* Recent Activity Feed */}
      <div>
        <RecentActivityTable reports={reports} loading={isLoading} />
      </div>
    </div>
  );
}
