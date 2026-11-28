import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { officerClient } from '../lib/api';
import PageHeader from '../components/PageHeader';

export interface AuditLogEntry {
  id: string;
  reference: string;
  actor: string;
  action: string;
  detail: string;
  metadata: unknown;
  resourceType: string;
  outcome: string;
  timestamp: string;
  category: 'status_change' | 'officer_reply' | 'assignment' | 'alert_approval';
}

export default function AuditLogsPage() {
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const { data: logs = [], isLoading, isError, error, refetch } = useQuery<AuditLogEntry[]>({
    queryKey: ['officer-audit-logs', fromDate, toDate],
    queryFn: async () => {
      const data = await officerClient.getAuditLogs({
        from: fromDate ? new Date(fromDate).toISOString() : undefined,
        to: toDate ? new Date(`${toDate}T23:59:59.999Z`).toISOString() : undefined,
      });
      return data.logs.map((log) => ({
        id: log.id,
        reference: log.resourceId,
        actor: log.actorId,
        action: log.action,
        detail: `${log.resourceType} · ${log.outcome}`,
        metadata: log.metadata,
        resourceType: log.resourceType,
        outcome: log.outcome,
        timestamp: log.createdAt,
        category: log.action === 'alert_approve'
          ? 'alert_approval'
          : log.action === 'message_send'
            ? 'officer_reply'
            : log.action === 'report_assign'
              ? 'assignment'
              : 'status_change',
      }));
    },
  });

  const filteredLogs = logs.filter((l) => (filterCategory === 'all' || l.category === filterCategory));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Governance / Recordkeeping"
        title="Enforcement Audit Trail"
        description="Append-only record of officer actions, status transitions, and public alert broadcasts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="text-xs font-semibold px-3 py-2 bg-white border border-[var(--color-border)] rounded-lg focus:outline-none"
          >
            <option value="all">All Action Types</option>
            <option value="status_change">Status Changes</option>
            <option value="officer_reply">Officer Replies</option>
            <option value="assignment">Assignments</option>
            <option value="alert_approval">Alert Approvals</option>
          </select>
          <label className="text-xs text-slate-600">From <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="ml-1 rounded-lg border px-2 py-2"/></label>
          <label className="text-xs text-slate-600">To <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="ml-1 rounded-lg border px-2 py-2"/></label>
            <button onClick={() => refetch()} className="min-h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50">Refresh</button>
          </div>
        }
      />

      {/* Error Banner */}
      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
        >
          <div>
            <p className="text-sm font-bold text-[var(--color-danger)]">
              Failed to load audit logs from server
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">
              {error instanceof Error ? error.message : 'Could not retrieve audit trail. The server may be offline.'}
            </p>
          </div>
          <button
            onClick={() => refetch()}
            className="text-xs font-semibold px-3 py-1.5 bg-[var(--color-danger)] text-white rounded-lg hover:opacity-90 transition-opacity"
          >
            Retry
          </button>
        </div>
      )}

      {/* Append-only DB role enforcement notice */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-700 flex items-start gap-3">
        <span className="text-base mt-0.5">🔒</span>
        <div className="space-y-1">
          <p className="font-bold text-slate-900">Database Role Enforcement (Append-Only Architecture):</p>
          <p className="leading-relaxed">
            The application database role has no <code className="bg-slate-200 px-1 py-0.5 rounded text-slate-800">UPDATE</code> or <code className="bg-slate-200 px-1 py-0.5 rounded text-slate-800">DELETE</code> permissions on the audit log table (<code className="bg-slate-200 px-1 py-0.5 rounded text-slate-800">REVOKE UPDATE, DELETE ON audit_log FROM app_role;</code>). Records can only be inserted, ensuring an append-only verifiable audit trail.
          </p>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-white shadow-sm">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--color-bg-muted)] text-xs uppercase tracking-wide text-[var(--color-text-secondary)] border-b border-[var(--color-border)]">
            <tr>
              <th className="px-5 py-3.5 font-semibold">Timestamp</th>
              <th className="px-5 py-3.5 font-semibold">Actor / Officer</th>
              <th className="px-5 py-3.5 font-semibold">Action</th>
              <th className="px-5 py-3.5 font-semibold">Case / Notice Reference</th>
              <th className="px-5 py-3.5 font-semibold">Audit Detail</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-[var(--color-text-secondary)]">
                  Loading audit logs…
                </td>
              </tr>
            ) : isError ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-[var(--color-danger)]">
                  <div className="space-y-2">
                    <p className="font-semibold">Unable to load audit logs.</p>
                    <button
                      onClick={() => refetch()}
                      className="text-xs font-semibold px-3 py-1.5 bg-[var(--color-brand-primary)] text-white rounded-lg hover:bg-[var(--color-brand-primary-hover)] transition-colors"
                    >
                      Retry
                    </button>
                  </div>
                </td>
              </tr>
            ) : filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-[var(--color-text-secondary)]">
                  No audit logs recorded for this filter.
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => (
                <React.Fragment key={log.id}><tr className="hover:bg-[var(--color-bg-subtle)] transition-colors">
                  <td className="px-5 py-4 text-xs text-[var(--color-text-secondary)] whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString('en-GB')}
                  </td>
                  <td className="px-5 py-4 font-semibold text-[var(--color-text-primary)]">
                    {log.actor}
                  </td>
                  <td className="px-5 py-4">
                    <span className={`font-mono text-xs px-2 py-1 rounded border font-semibold ${log.action.includes('alert') ? 'bg-amber-50 text-amber-900 border-amber-200' : log.action.includes('message') ? 'bg-indigo-50 text-indigo-900 border-indigo-200' : 'bg-blue-50 text-blue-900 border-blue-200'}`}>
                      {log.action}
                    </span>
                  </td>
                  <td className="px-5 py-4 font-mono font-bold text-[var(--color-brand-primary)]">
                    {log.reference}
                  </td>
                  <td className="px-5 py-4 text-xs text-[var(--color-text-primary)] max-w-md leading-relaxed">
                    <button onClick={() => setExpandedId(expandedId === log.id ? null : log.id)} aria-expanded={expandedId === log.id} className="font-semibold text-blue-700 hover:underline">{expandedId === log.id ? 'Hide details' : 'Inspect details'}</button>
                  </td>
                </tr>{expandedId === log.id && <tr><td colSpan={5} className="bg-slate-50 px-5 py-4"><dl className="grid gap-3 text-xs sm:grid-cols-3"><div><dt className="font-semibold text-slate-500">Resource</dt><dd className="mt-1 text-slate-900">{log.resourceType}</dd></div><div><dt className="font-semibold text-slate-500">Outcome</dt><dd className="mt-1 text-slate-900">{log.outcome}</dd></div><div className="sm:col-span-3"><dt className="font-semibold text-slate-500">Metadata</dt><dd className="mt-1 rounded-lg border bg-white p-3">{log.metadata && typeof log.metadata === 'object' ? <div className="grid gap-2 sm:grid-cols-2">{Object.entries(log.metadata as Record<string, unknown>).map(([key, value]) => <div key={key} className="break-words"><span className="font-semibold text-slate-700">{key}:</span> <span>{typeof value === 'string' ? value : JSON.stringify(value)}</span></div>)}</div> : <span>{log.metadata == null ? 'No metadata recorded' : String(log.metadata)}</span>}</dd></div></dl></td></tr>}</React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
