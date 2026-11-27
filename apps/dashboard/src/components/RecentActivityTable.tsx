import { useNavigate, Link } from 'react-router-dom';
import { categoryLabels } from '@reportsafe/ui-tokens';
import type { OfficerReport } from '@reportsafe/api-client';
import StatusChip from './StatusChip';

interface RecentActivityTableProps {
  reports: OfficerReport[];
  loading?: boolean;
}

function relativeTime(dateStr: string) {
  const diffMs = Date.now() - Date.parse(dateStr);
  const minutes = Math.max(0, Math.floor(diffMs / 60000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d ago` : new Date(dateStr).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export default function RecentActivityTable({ reports, loading }: RecentActivityTableProps) {
  const navigate = useNavigate();

  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-1)] shadow-xs overflow-hidden">
      {/* Table Header Band */}
      <div className="flex items-center justify-between border-b border-[var(--border)]/70 bg-[var(--surface-2)]/40 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded bg-[var(--brand-light)] text-[var(--brand)] text-xs font-bold" aria-hidden="true">
            📋
          </span>
          <div>
            <h3 className="text-xs font-bold text-[var(--text-primary)]">
              Latest Incoming Reports
            </h3>
            <p className="text-[10px] text-[var(--text-muted)]">
              Real-time station case queue
            </p>
          </div>
        </div>

        <Link
          to="/inbox"
          className="text-xs font-bold text-[var(--brand)] hover:underline flex items-center gap-1"
        >
          View Case Inbox
          <span aria-hidden="true">→</span>
        </Link>
      </div>

      {/* Content State */}
      {loading ? (
        <div className="p-4 space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-[var(--surface-2)]" />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-8 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-[var(--surface-2)] text-[var(--text-muted)] mb-3">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M4 5.5h16v13H4z" />
              <path d="M4 13h4l1.5 2h5L16 13h4" />
            </svg>
          </div>
          <p className="text-sm font-bold text-[var(--text-primary)]">
            No active incident reports in station queue
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm">
            Citizen reports submitted in your assigned area will automatically appear here.
          </p>
          <Link
            to="/inbox"
            className="mt-4 rounded-lg bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[var(--brand-hover)]"
          >
            Check Filtered Archives
          </Link>
        </div>
      ) : (
        <>
          {/* Desktop Table View (>= 640px) */}
          <div className="hidden sm:block overflow-x-auto dashboard-scrollbar">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-2)]/30 text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-2.5">Reference ID</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Area</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Reported</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]/40">
                {reports.slice(0, 6).map((report) => (
                  <tr
                    key={report.id}
                    onClick={() => navigate(`/reports/${report.id}`)}
                    className="cursor-pointer hover:bg-[var(--surface-2)]/50 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono font-bold text-[var(--brand)]">
                      {report.publicReference}
                    </td>
                    <td className="px-4 py-3 font-medium text-[var(--text-primary)]">
                      {categoryLabels[report.category] ?? report.category}
                    </td>
                    <td className="px-4 py-3 text-[var(--text-secondary)]">
                      <span className="inline-flex items-center gap-1">
                        <span aria-hidden="true" className="text-[var(--text-muted)]">⌖</span>
                        {report.areaCode ?? 'Lusaka'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusChip status={report.status} />
                    </td>
                    <td className="px-4 py-3 text-[var(--text-muted)] tabular-nums" title={new Date(report.createdAt).toLocaleString('en-GB')}>
                      {relativeTime(report.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/reports/${report.id}`);
                        }}
                        className="text-[11px] font-bold text-[var(--brand)] hover:underline"
                      >
                        Inspect →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View (< 640px) */}
          <div className="divide-y divide-[var(--border)]/40 sm:hidden">
            {reports.slice(0, 6).map((report) => (
              <div
                key={report.id}
                onClick={() => navigate(`/reports/${report.id}`)}
                className="p-3.5 hover:bg-[var(--surface-2)]/40 active:bg-[var(--surface-2)] transition-colors cursor-pointer space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[var(--brand)]">
                    {report.publicReference}
                  </span>
                  <StatusChip status={report.status} size="sm" />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text-primary)]">
                    {categoryLabels[report.category] ?? report.category}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {relativeTime(report.createdAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] pt-0.5">
                  <span>Area: {report.areaCode ?? 'Lusaka'}</span>
                  <span className="font-bold text-[var(--brand)]">Inspect →</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
