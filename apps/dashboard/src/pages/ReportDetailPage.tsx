import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { categoryLabels } from '@reportsafe/ui-tokens';
import type { ReportStatus } from '@reportsafe/ui-tokens';
import { officerClient, getCurrentOfficer } from '../lib/api';
import StatusChip from '../components/StatusChip';

export default function ReportDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentOfficer = getCurrentOfficer();
  const isSupervisor =
    currentOfficer.role === 'supervisor' ||
    currentOfficer.role === 'STATION_SUPERVISOR' ||
    currentOfficer.role === 'DISTRICT_COMMANDER' ||
    currentOfficer.role === 'PROVINCIAL_COMMANDER' ||
    currentOfficer.role === 'SYSTEM_ADMIN' ||
    currentOfficer.role === 'admin';
  const exactLocationQuery = useQuery({
    queryKey: ['officer-report-exact-location', id],
    queryFn: () => officerClient.getExactLocation(id!),
    enabled: !!id && isSupervisor,
  });

  const [replyBody, setReplyBody] = useState('');
  const [newStatus, setNewStatus] = useState<ReportStatus>('in_progress');
  const [statusReason, setStatusReason] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [assignmentOfficerId, setAssignmentOfficerId] = useState('');
  const [assignmentReason, setAssignmentReason] = useState('');
  const [escalationReason, setEscalationReason] = useState('');
  const [escalationDestination, setEscalationDestination] = useState<'station' | 'district' | 'province'>('station');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['officer-report', id],
    queryFn: async () => {
      return await officerClient.getReport(id!);
    },
    enabled: !!id,
  });
  const report = data?.report;
  const messages = data?.messages ?? [];

  // Reply mutation
  const replyMutation = useMutation({
    mutationFn: async (body: string) => {
      return await officerClient.replyToReport(id!, body);
    },
    onSuccess: () => {
      setReplyBody('');
      setFeedback('Your reply was sent to the citizen thread.');
      queryClient.invalidateQueries({ queryKey: ['officer-report', id] });
    },
  });

  // Status change mutation
  const statusMutation = useMutation({
    mutationFn: async ({ status, reason }: { status: ReportStatus; reason: string }) => {
      return await officerClient.updateReportStatus(id!, status, reason);
    },
    onSuccess: () => {
      setStatusReason('');
      setFeedback('The case status and justification were added to the audit history.');
      queryClient.invalidateQueries({ queryKey: ['officer-report', id] });
      queryClient.invalidateQueries({ queryKey: ['officer-reports'] });
    },
  });

  const assignmentMutation = useMutation({
    mutationFn: async () => officerClient.assignReport(id!, assignmentOfficerId.trim(), assignmentReason.trim()),
    onSuccess: () => {
      setAssignmentReason('');
      setFeedback('The report was assigned and the assignment history was recorded.');
      queryClient.invalidateQueries({ queryKey: ['officer-report', id] });
      queryClient.invalidateQueries({ queryKey: ['officer-reports'] });
    },
  });

  const escalationMutation = useMutation({
    mutationFn: async () => officerClient.escalateReport(id!, escalationDestination, escalationReason.trim()),
    onSuccess: () => {
      setEscalationReason('');
      setFeedback('The report escalation was recorded and sent to the authorised destination.');
      queryClient.invalidateQueries({ queryKey: ['officer-report', id] });
      queryClient.invalidateQueries({ queryKey: ['officer-reports'] });
    },
  });

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyBody.trim() || replyMutation.isPending) return;
    replyMutation.mutate(replyBody.trim());
  };

  const handleUpdateStatus = (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusReason.trim()) {
      setStatusError('A formal justification reason is required for any status modification.');
      return;
    }
    setStatusError(null);
    statusMutation.mutate({ status: newStatus, reason: statusReason.trim() });
  };

  if (isLoading) {
    return (
      <div className="animate-pulse space-y-4 max-w-4xl">
        <div className="h-6 w-32 bg-[var(--color-bg-muted)] rounded" />
        <div className="h-64 bg-white rounded-xl border border-[var(--color-border)] p-6" />
      </div>
    );
  }

  if (isError || !report) {
    return (
      <div className="space-y-4 max-w-4xl">
        <button
          onClick={() => navigate('/inbox')}
          className="text-sm font-medium text-[var(--color-text-link)] hover:underline flex items-center gap-1"
        >
          ← Back to case inbox
        </button>
        <div className="p-6 bg-white rounded-xl border border-[var(--color-danger)] text-[var(--color-danger)] space-y-3 shadow-sm">
          <p className="font-bold text-base">Could not load report details.</p>
          <p className="text-xs text-[var(--color-text-secondary)]">
            {error instanceof Error ? error.message : 'The report could not be retrieved from the server.'}
          </p>
          <div className="flex items-center gap-3 pt-2">
            <button
              onClick={() => refetch()}
              className="text-xs font-semibold px-4 py-2 bg-[var(--color-brand-primary)] text-white rounded-lg hover:bg-[var(--color-brand-primary-hover)] transition-colors"
            >
              Retry
            </button>
            <button
              onClick={() => navigate('/inbox')}
              className="text-xs font-semibold px-4 py-2 border border-[var(--color-border)] text-[var(--color-text-primary)] rounded-lg hover:bg-[var(--color-bg-subtle)] transition-colors"
            >
              Return to inbox
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Station boundary permission check
  const isCrossStation = report.stationId && currentOfficer.station && report.stationId !== currentOfficer.station;
  if (isCrossStation) {
    return (
      <div className="space-y-6 max-w-2xl">
        <button
          onClick={() => navigate('/inbox')}
          className="text-sm font-medium text-[var(--color-text-link)] hover:underline flex items-center gap-1"
        >
          ← Back to case inbox
        </button>
        <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🚫</span>
            <h1 className="text-lg font-bold text-red-900">Access Denied (Station Boundary Enforcement)</h1>
          </div>
          <p className="text-sm text-red-800 leading-relaxed">
            Case <strong>{report.publicReference}</strong> is under the jurisdiction of station{' '}
            <strong>{report.stationId}</strong>. Your account (<strong>{currentOfficer.name}</strong>) is assigned to{' '}
            <strong>{currentOfficer.station}</strong>. Officers at another station receive "no access" under section 4.2 data segregation rules.
          </p>
          <div className="pt-2">
            <button
              onClick={() => navigate('/inbox')}
              className="text-xs font-semibold px-4 py-2 bg-red-700 text-white rounded-lg hover:bg-red-800"
            >
              Return to your station inbox
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-5">
      <nav aria-label="Breadcrumb" className="text-xs font-semibold text-[#44474E]"><button onClick={() => navigate('/inbox')} className="hover:text-[#002046] hover:underline">Case Inbox</button><span className="mx-2 text-slate-400">/</span><span className="text-[#1A1B1E]">{report.publicReference}</span></nav>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#C4C6CF] pb-4"><div><p className="text-[10px] font-bold uppercase tracking-widest text-[#44474E]">Case detail & triage</p><h1 className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#1A1B1E]">Case {report.publicReference}</h1><p className="mt-1 text-xs text-[#44474E]">Submitted {new Date(report.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</p></div><StatusChip status={report.status}/></div>
      {feedback && <div role="status" className="flex items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900"><span>{feedback}</span><button aria-label="Dismiss notification" onClick={() => setFeedback(null)} className="rounded px-2 py-1 text-lg leading-none hover:bg-emerald-100">×</button></div>}

      <div className="grid gap-5 lg:grid-cols-12">
      <div className="space-y-5 lg:col-span-7">
      {/* Case Details Card */}
      <section className="flex flex-col gap-4 rounded-lg border border-[#C4C6CF] bg-white p-5 lg:col-span-7">
        <h2 className="text-lg font-bold text-[#1A1B1E]">Incident Overview</h2>

        <dl className="grid grid-cols-2 gap-4 border-y border-[#E0E2EC] py-4 text-sm sm:grid-cols-4">
          <div className="space-y-1">
            <dt className="text-xs text-[var(--color-text-secondary)] font-medium uppercase">
              Category
            </dt>
            <dd className="font-semibold text-[var(--color-text-primary)] capitalize">
              {categoryLabels[report.category] ?? report.category}
            </dd>
          </div>

          <div className="space-y-1">
            <dt className="text-xs text-[var(--color-text-secondary)] font-medium uppercase">
              Lusaka Area
            </dt>
            <dd className="font-semibold text-[var(--color-text-primary)]">
              {report.areaCode ?? 'Unspecified'}
            </dd>
          </div>

          <div className="space-y-1">
            <dt className="text-xs text-[var(--color-text-secondary)] font-medium uppercase">
              Assigned Station
            </dt>
            <dd className="font-semibold text-[var(--color-text-primary)]">
              {report.stationId ?? '—'}
            </dd>
          </div>

          <div className="space-y-1">
            <dt className="text-xs text-[var(--color-text-secondary)] font-medium uppercase">
              Submitted
            </dt>
            <dd className="text-[var(--color-text-primary)] font-medium">
              {new Date(report.createdAt).toLocaleString('en-GB')}
            </dd>
          </div>
        </dl>
        <section><h3 className="text-xs font-bold uppercase tracking-wider text-[#44474E]">Incident description</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#1A1B1E]">{report.description}</p></section>

        {/* Role-based coordinate visibility */}
        <div className="space-y-2 rounded-lg border border-[#C4C6CF] bg-[#F4F3F7] p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <span>📍</span> Geographic Coordinates Access:
            </span>
            {isSupervisor ? (
              <span className="px-2 py-0.5 rounded bg-green-100 text-green-800 font-bold border border-green-300">
                Supervisor Privileged View
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold border border-amber-300">
                Area-Level Officer View
              </span>
            )}
          </div>

          {isSupervisor ? (
            exactLocationQuery.isLoading ? (
              <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-1)] p-3 text-xs text-[var(--text-secondary)]">
                Loading authorized location details…
              </p>
            ) : exactLocationQuery.data ? (
              <div className="space-y-2 rounded-lg border border-[var(--success-border)] bg-[var(--surface-1)] p-3 text-[var(--text-primary)]">
                <p className="font-mono text-sm">
                  {exactLocationQuery.data.latitude.toFixed(7)}, {exactLocationQuery.data.longitude.toFixed(7)}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {exactLocationQuery.data.accuracyMeters === null
                    ? 'Accuracy not provided'
                    : `GPS accuracy ±${Math.round(exactLocationQuery.data.accuracyMeters)} m`}
                  {' · '}
                  {exactLocationQuery.data.capturedAt
                    ? `Captured ${new Date(exactLocationQuery.data.capturedAt).toLocaleString('en-GB')}`
                    : 'Capture time unavailable'}
                </p>
                {exactLocationQuery.data.locationLabel ? (
                  <p className="text-xs text-[var(--text-secondary)]">{exactLocationQuery.data.locationLabel}</p>
                ) : null}
                <a
                  href={`https://www.openstreetmap.org/?mlat=${exactLocationQuery.data.latitude}&mlon=${exactLocationQuery.data.longitude}#map=17/${exactLocationQuery.data.latitude}/${exactLocationQuery.data.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-9 items-center rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)] hover:bg-[var(--surface-2)]"
                >
                  Open GPS pin in OpenStreetMap
                </a>
                <p className="text-[10px] text-[var(--text-muted)]">
                  Opening the map shares these coordinates with OpenStreetMap.
                </p>
              </div>
            ) : exactLocationQuery.isError ? (
              <p role="status" className="rounded-lg border border-[var(--border)] bg-[var(--surface-1)] p-3 text-xs text-[var(--text-secondary)]">
                {exactLocationQuery.error instanceof Error
                  ? exactLocationQuery.error.message
                  : 'No exact location is available for this report.'}
              </p>
            ) : (
              <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-1)] p-3 text-xs text-[var(--text-secondary)]">
                No exact location was included with this report.
              </p>
            )
          ) : (
            <div className="p-3 bg-white rounded-lg border border-amber-200 text-slate-600">
              <span className="font-semibold text-amber-900">
                🔒 Exact coordinates withheld — Supervisor access required.
              </span>
              <p className="mt-0.5">
                Officer accounts are restricted to area-level triage (<strong>{report.areaCode ?? 'Unspecified'}</strong>) to protect citizen anonymity.
              </p>
            </div>
          )}
        </div>

      </section>

      <section className="flex flex-col gap-4 rounded-lg border border-[#C4C6CF] bg-white p-5">
        <div><h2 className="text-lg font-bold">Audited Status History</h2><p className="mt-1 text-xs text-[#44474E]">Recorded status changes and their justification reasons.</p></div>
        <ol className="space-y-3">{data.statusHistory.length ? data.statusHistory.map((entry) => <li key={entry.id} className="relative flex gap-3 border-l-2 border-[#D7E0F5] pl-4 pb-2"><span className="absolute -left-[5px] top-1 h-2 w-2 rounded-full bg-[#0B57D0]"/><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-bold">{entry.changedBy ?? 'System'}</span><span className="rounded bg-[#D3E3FD] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#041E49]">{entry.oldStatus ?? 'Created'} → {entry.newStatus}</span></div><time className="text-[10px] text-[#44474E]">{new Date(entry.changedAt).toLocaleString('en-GB')}</time></div>{entry.reason && <p className="mt-2 text-sm leading-5 text-[#44474E]">{entry.reason}</p>}</div></li>) : <li className="text-sm text-[#44474E]">No status changes recorded.</li>}</ol>
      </section>
      </div>

      <div className="space-y-5 lg:col-span-5">
      <section className="flex flex-col gap-4 rounded-lg border border-[#C4C6CF] bg-white p-5">
        <header><h2 className="text-lg font-bold">Update Case Status</h2><p className="mt-1 text-xs text-[#44474E]">Transitions require a non-empty justification reason.</p></header>
        <div className="flex items-start gap-2 rounded bg-[#FFE0B2] px-3 py-2.5 text-xs leading-5 text-[#4A2500]"><span aria-hidden="true" className="font-bold">!</span><span>Append-only action: Status changes and justifications are permanently recorded in the enforcement audit trail.</span></div>
        {statusMutation.isError && (
          <div role="alert" className="rounded-lg border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-3 text-xs text-[var(--color-danger)]">
            Failed to update report status: {statusMutation.error instanceof Error ? statusMutation.error.message : 'Server error'}
          </div>
        )}
        <form onSubmit={handleUpdateStatus} className="space-y-4">
          <div className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#1A1B1E]">
                Target Status
              </label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as ReportStatus)}
                className="w-full rounded border border-[#C4C6CF] bg-white px-3 py-2.5 text-sm focus:border-[#002046] focus:outline-none focus:ring-1 focus:ring-[#002046]"
              >
                <option value="new">New</option>
                <option value="in_progress">In review</option>
                <option value="resolved">Resolved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#1A1B1E]">
                Officer Justification (Required)
              </label>
              <textarea
                rows={3}
                required
                placeholder="State the official justification reason…"
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                className="w-full rounded border border-[#C4C6CF] bg-white px-3 py-2.5 text-sm focus:border-[#002046] focus:outline-none focus:ring-1 focus:ring-[#002046]"
              />
            </div>
          </div>

          {statusError && (
            <p className="text-xs text-[var(--color-danger)] font-medium">{statusError}</p>
          )}

          <button
            type="submit"
            disabled={statusMutation.isPending || !statusReason.trim()}
            className="min-h-11 rounded bg-[#002046] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#1B365D] disabled:opacity-50"
          >
            {statusMutation.isPending ? 'Logging update…' : 'Record status change'}
          </button>
          <p className="text-xs text-slate-500">Every status update is recorded in the append-only audit trail with your justification.</p>
        </form>
      </section>

      {(currentOfficer.role === 'STATION_SUPERVISOR' || currentOfficer.role === 'supervisor') && (
        <section className="flex flex-col gap-4 rounded-lg border border-[#C4C6CF] bg-white p-5">
          <header><h2 className="text-lg font-bold">Assign Investigating Officer</h2><p className="mt-1 text-xs text-[#44474E]">Assignment is restricted to officers in this station.</p></header>
          {assignmentMutation.isError && <p role="alert" className="text-xs text-red-700">{assignmentMutation.error instanceof Error ? assignmentMutation.error.message : 'Assignment failed'}</p>}
          <label className="space-y-1.5">
            <span className="block text-xs font-bold text-[#1A1B1E]">Officer UUID</span>
            <input value={assignmentOfficerId} onChange={(event) => setAssignmentOfficerId(event.target.value)} placeholder="Enter eligible investigating officer ID" className="w-full rounded border border-[#C4C6CF] px-3 py-2.5 text-sm" />
          </label>
          <label className="space-y-1.5">
            <span className="block text-xs font-bold text-[#1A1B1E]">Assignment reason</span>
            <textarea rows={2} value={assignmentReason} onChange={(event) => setAssignmentReason(event.target.value)} className="w-full rounded border border-[#C4C6CF] px-3 py-2.5 text-sm" />
          </label>
          <button type="button" disabled={!assignmentOfficerId.trim() || assignmentReason.trim().length < 3 || assignmentMutation.isPending} onClick={() => assignmentMutation.mutate()} className="rounded bg-[#002046] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">
            {assignmentMutation.isPending ? 'Assigning…' : 'Assign report'}
          </button>
        </section>
      )}

      <section className="flex flex-col gap-4 rounded-lg border border-[#C4C6CF] bg-white p-5">
        <header><h2 className="text-lg font-bold">Escalate Report</h2><p className="mt-1 text-xs text-[#44474E]">Escalation is recorded and remains within authorised command scope.</p></header>
        {escalationMutation.isError && <p role="alert" className="text-xs text-red-700">{escalationMutation.error instanceof Error ? escalationMutation.error.message : 'Escalation failed'}</p>}
        <label className="space-y-1.5">
          <span className="block text-xs font-bold text-[#1A1B1E]">Destination</span>
          <select value={escalationDestination} onChange={(event) => setEscalationDestination(event.target.value as 'station' | 'district' | 'province')} className="w-full rounded border border-[#C4C6CF] px-3 py-2.5 text-sm">
            <option value="station">Station supervisor</option>
            <option value="district">District command</option>
            <option value="province">Provincial command</option>
          </select>
        </label>
        <label className="space-y-1.5">
          <span className="block text-xs font-bold text-[#1A1B1E]">Escalation reason</span>
          <textarea rows={2} value={escalationReason} onChange={(event) => setEscalationReason(event.target.value)} className="w-full rounded border border-[#C4C6CF] px-3 py-2.5 text-sm" />
        </label>
        <button type="button" disabled={escalationReason.trim().length < 3 || escalationMutation.isPending} onClick={() => escalationMutation.mutate()} className="rounded border border-[#002046] px-4 py-2.5 text-sm font-bold text-[#002046] disabled:opacity-50">
          {escalationMutation.isPending ? 'Escalating…' : 'Escalate report'}
        </button>
      </section>

      {/* Messages Thread and Anonymous Officer Reply */}
      <section className="flex flex-col gap-4 rounded-lg border border-[#C4C6CF] bg-white p-5">
        <header className="flex items-center justify-between gap-2 border-b border-[#C4C6CF] pb-3"><h2 className="text-lg font-bold">Citizen Thread</h2><span className="rounded-full bg-[#D7E0F5] px-2 py-1 text-[10px] font-bold text-[#131C2B]">Secure relay</span></header>
        <p className="text-xs leading-5 text-[#44474E]">Replies are securely relayed to the citizen without revealing personal officer details.</p>

        {replyMutation.isError && (
          <div role="alert" className="p-3 text-xs text-[var(--color-danger)] bg-[var(--color-danger-subtle)] rounded-lg border border-[var(--color-danger)]">
            Failed to send message: {replyMutation.error instanceof Error ? replyMutation.error.message : 'Server error'}
          </div>
        )}

        {messages.length === 0 ? (
          <div className="rounded-lg bg-[var(--color-bg-subtle)] p-6 text-center text-sm text-[var(--color-text-secondary)]">
            No messages sent yet. Use the form below to send an anonymous inquiry to the citizen.
          </div>
        ) : (
          <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {messages.map((m) => {
              const isOfficer = m.senderType === 'officer';
              return (
                <li
                  key={m.id}
                  className={`max-w-[90%] space-y-1 rounded-lg border p-3 text-sm ${
                    isOfficer
                      ? 'ml-auto border-[#BFDBFE] bg-[#EFF6FF]'
                      : 'mr-auto border-[#C4C6CF] bg-[#F4F3F7]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className={`font-semibold ${isOfficer ? 'text-[#002046]' : 'text-[#1A1B1E]'}`}>
                      {isOfficer ? `${currentOfficer.name || 'Officer'}${currentOfficer.station ? ` (${currentOfficer.station})` : ''}` : 'Citizen (Anonymous)'}
                    </span>
                    <time className="font-mono text-[10px] text-[#44474E]">{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                  </div>
                  <p className="text-[var(--color-text-primary)] leading-relaxed">{m.body}</p>
                </li>
              );
            })}
          </ul>
        )}

        {/* Reply form */}
        <form onSubmit={handleSendReply} className="flex flex-col gap-3 border-t border-[#C4C6CF] pt-4">
          <label className="text-xs font-bold text-[#1A1B1E]">Reply to citizen</label>
          <textarea
            rows={3}
            required
            placeholder="Write an official update to the citizen…"
            value={replyBody}
            onChange={(e) => setReplyBody(e.target.value)}
            className="w-full rounded border border-[#C4C6CF] bg-white p-3 text-sm focus:border-[#002046] focus:outline-none focus:ring-1 focus:ring-[#002046]"
          />
          <button
            type="submit"
            disabled={replyMutation.isPending || !replyBody.trim()}
            className="min-h-11 rounded bg-[#002046] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#1B365D] disabled:opacity-50"
          >
            {replyMutation.isPending ? 'Sending reply…' : 'Send anonymous reply to citizen'}
          </button>
        </form>
      </section>
      </div>
      </div>
    </div>
  );
}
