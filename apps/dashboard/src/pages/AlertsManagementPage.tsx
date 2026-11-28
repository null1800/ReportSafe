import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { lusakaAreas } from '@reportsafe/ui-tokens';
import { getCurrentOfficer, officerClient } from '../lib/api';
import PageHeader from '../components/PageHeader';

export interface AlertDraft {
  id: string;
  title: string;
  message: string;
  targetArea: string;
  createdBy?: string | null;
  createdAt: string;
  approvedBy?: string | null;
  status: 'pending_review' | 'approved' | 'published' | 'expired' | 'cancelled' | 'rejected';
}

export default function AlertsManagementPage() {
  const queryClient = useQueryClient();
  const currentOfficer = getCurrentOfficer();
  const [showDraftModal, setShowDraftModal] = useState(false);
  const [broadcastNotification, setBroadcastNotification] = useState<string | null>(null);
  const [dualControlNotice, setDualControlNotice] = useState<string | null>(null);
  const [alertTab, setAlertTab] = useState<'pending' | 'active' | 'archived'>('pending');

  // Form state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [area, setArea] = useState<string>(() => lusakaAreas[0] ?? 'Matero');

  const { data: alerts = [], isLoading, isError, error, refetch } = useQuery<AlertDraft[]>({
    queryKey: ['officer-alerts'],
    queryFn: async () => {
      return (await officerClient.listOfficerAlerts()).map((a): AlertDraft => ({
        id: a.id, title: a.title, message: a.message, targetArea: a.targetArea,
        createdBy: a.createdBy, createdAt: a.createdAt, approvedBy: a.approvedBy,
        status: a.status === 'draft' ? 'pending_review' : a.status,
      }));
    },
  });

  const createMutation = useMutation({
    mutationFn: async (draft: { title: string; message: string; targetArea: string }) => {
      return officerClient.createAlert(draft);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['officer-alerts'] });
      setTitle('');
      setBody('');
      setShowDraftModal(false);
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (id: string) => {
      return officerClient.approveAlert(id);
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['officer-alerts'] });
      setBroadcastNotification(`✓ Alert ${id} approved and broadcast.`);
      setTimeout(() => setBroadcastNotification(null), 6000);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (id: string) => {
      return officerClient.rejectAlert(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['officer-alerts'] });
    },
  });

  const handleCreateDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim() || createMutation.isPending) return;
    createMutation.mutate({
      title: title.trim(),
      message: body.trim(),
      targetArea: area,
    });
  };

  const handleApproveAlert = (alertToApprove: AlertDraft) => {
    if (alertToApprove.createdBy && alertToApprove.createdBy === currentOfficer.id) {
      setDualControlNotice('Dual-Control Rule: A secondary supervisor must approve alerts created by your account.');
      return;
    }
    setDualControlNotice(null);
    approveMutation.mutate(alertToApprove.id);
  };

  const handleRejectAlert = (id: string) => {
    rejectMutation.mutate(id);
  };

  const visibleAlerts = alerts.filter((item) => alertTab === 'pending'
    ? item.status === 'pending_review' || item.status === 'approved'
    : alertTab === 'active'
      ? item.status === 'published'
      : item.status === 'expired' || item.status === 'cancelled' || item.status === 'rejected');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Public communications"
        title="Area Notices"
        description="Draft, review, and broadcast public safety notices across Lusaka with dual-control approval."
        actions={
          <>
            <button onClick={() => refetch()} className="min-h-11 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50">Refresh</button>
            <button onClick={() => setShowDraftModal(true)} className="min-h-11 rounded-lg bg-blue-700 px-4 text-sm font-bold text-white shadow-sm hover:bg-blue-800">+ Draft New Notice</button>
          </>
        }
      />

      {/* Broadcast Notification Banner */}
      {broadcastNotification && (
        <div className="bg-green-50 border-2 border-green-300 rounded-xl p-4 text-sm text-green-900 font-semibold shadow-sm animate-fade-in flex items-center justify-between">
          <span>{broadcastNotification}</span>
          <button
            onClick={() => setBroadcastNotification(null)}
            className="text-xs text-green-700 hover:text-green-900 ml-4 font-bold"
          >
            ✕ Dismiss
          </button>
        </div>
      )}

      {/* Error Banner */}
      {isError && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
        >
          <div>
            <p className="text-sm font-bold text-[var(--color-danger)]">
              Failed to load area notices from server
            </p>
            <p className="text-xs text-[var(--color-text-secondary)]">
              {error instanceof Error ? error.message : 'Could not retrieve alerts. The server may be offline.'}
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

      {/* Dual control policy reminder */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-900 flex items-start gap-3">
        <span className="text-base mt-0.5">⚠️</span>
        <div className="space-y-1">
          <p className="font-bold">Dual-Control Enforcement:</p>
          <p className="leading-relaxed">
            Public notices cannot be broadcast by the author alone. An officer drafts an alert (shows "Pending supervisor approval") and cannot self-approve. A secondary supervisor must sign off before the notice appears on the citizen app.
          </p>
        </div>
      </div>

      {dualControlNotice && <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"><p className="font-semibold">{dualControlNotice}</p><button aria-label="Dismiss notice" onClick={() => setDualControlNotice(null)} className="font-bold">×</button></div>}

      {approveMutation.isError && (
        <div role="alert" className="rounded-xl border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 text-sm text-[var(--color-danger)]">
          Alert approval failed: {approveMutation.error instanceof Error ? approveMutation.error.message : 'The approve route is unavailable.'}
        </div>
      )}
      {rejectMutation.isError && (
        <div role="alert" className="rounded-xl border border-[var(--color-danger)] bg-[var(--color-danger-subtle)] p-4 text-sm text-[var(--color-danger)]">
          Alert rejection failed: {rejectMutation.error instanceof Error ? rejectMutation.error.message : 'The reject route is unavailable.'}
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Alert status"><button role="tab" aria-selected={alertTab === 'pending'} onClick={() => setAlertTab('pending')} className={`rounded-full px-4 py-2 text-sm font-semibold ${alertTab === 'pending' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'}`}>Pending approval</button><button role="tab" aria-selected={alertTab === 'active'} onClick={() => setAlertTab('active')} className={`rounded-full px-4 py-2 text-sm font-semibold ${alertTab === 'active' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'}`}>Active broadcasts</button><button role="tab" aria-selected={alertTab === 'archived'} onClick={() => setAlertTab('archived')} className={`rounded-full px-4 py-2 text-sm font-semibold ${alertTab === 'archived' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700'}`}>Archived / expired</button></div>

      {/* Alerts Table */}
      <div className="overflow-x-auto rounded-xl border border-[var(--color-border)] bg-white shadow-sm">
        <table className="w-full text-sm text-left">
          <thead className="bg-[var(--color-bg-muted)] text-xs uppercase tracking-wide text-[var(--color-text-secondary)] border-b border-[var(--color-border)]">
            <tr>
              <th className="px-5 py-3.5 font-semibold">Title & Description</th>
              <th className="px-5 py-3.5 font-semibold">Lusaka Area</th>
              <th className="px-5 py-3.5 font-semibold">Author & Time</th>
              <th className="px-5 py-3.5 font-semibold">Status / Approval</th>
              <th className="px-5 py-3.5 font-semibold text-right">Dual-Control Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {isLoading ? (
              <tr>
              <td colSpan={5} className="px-5 py-12 text-center text-[var(--color-text-secondary)]">
                  Loading area notices…
                </td>
              </tr>
            ) : isError ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-[var(--color-danger)]">
                  <div className="space-y-2">
                    <p className="font-semibold">Unable to load area notices.</p>
                    <button
                      onClick={() => refetch()}
                      className="text-xs font-semibold px-3 py-1.5 bg-[var(--color-brand-primary)] text-white rounded-lg hover:bg-[var(--color-brand-primary-hover)] transition-colors"
                    >
                      Retry
                    </button>
                  </div>
                </td>
              </tr>
            ) : visibleAlerts.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center text-[var(--color-text-secondary)]">
                  No area notices currently recorded.
                </td>
              </tr>
            ) : (
              visibleAlerts.map((a) => {
                const isAuthor = a.createdBy && a.createdBy === currentOfficer.id;
                const canApprove = (currentOfficer.role === 'supervisor' || currentOfficer.role === 'admin') && !isAuthor;

                return (
                  <tr key={a.id} className="hover:bg-[var(--color-bg-subtle)] transition-colors">
                    <td className="px-5 py-4 max-w-xs space-y-1">
                      <p className="font-semibold text-[var(--color-text-primary)]">{a.title}</p>
                      <p className="text-xs text-[var(--color-text-secondary)] line-clamp-2">{a.message}</p>
                    </td>
                    <td className="px-5 py-4 font-medium text-[var(--color-text-primary)]">
                      {a.targetArea}
                    </td>
                    <td className="px-5 py-4 text-xs text-[var(--color-text-secondary)] space-y-0.5">
                      <p className="font-medium text-[var(--color-text-primary)]">{a.createdBy ?? 'Officer'}</p>
                      <p>{new Date(a.createdAt).toLocaleDateString()}</p>
                    </td>
                    <td className="px-5 py-4 text-xs">
                      {a.status === 'published' ? (
                        <div className="space-y-0.5">
                          <span className="font-semibold text-[var(--color-success)]">✓ Published to Citizen App</span>
                          {a.approvedBy && <p className="text-[10px] text-[var(--color-text-secondary)]">{a.approvedBy}</p>}
                        </div>
                      ) : a.status === 'rejected' ? (
                        <span className="font-semibold text-[var(--color-danger)]">✕ Rejected</span>
                      ) : (
                        <span className="font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          Pending Supervisor Approval
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {a.status === 'pending_review' ? (
                        <div className="flex items-center justify-end gap-2">
                          {isAuthor ? (
                            <div className="text-right">
                              <button
                                disabled
                                title="Author cannot approve own draft"
                                className="text-xs font-semibold px-2.5 py-1 bg-slate-200 text-slate-500 rounded cursor-not-allowed border border-slate-300"
                              >
                                Self-Approval Blocked
                              </button>
                            </div>
                          ) : canApprove ? (
                            <button
                              onClick={() => handleApproveAlert(a)}
                              disabled={approveMutation.isPending}
                              className="text-xs font-semibold px-3 py-1 bg-[var(--color-success)] text-white rounded hover:opacity-90 shadow-sm disabled:opacity-50"
                            >
                              {approveMutation.isPending ? 'Approving…' : 'Approve & Broadcast'}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">Supervisor access required</span>
                          )}
                          {!isAuthor && (
                            <button
                              onClick={() => handleRejectAlert(a.id)}
                              disabled={rejectMutation.isPending}
                              className="text-xs font-semibold px-2.5 py-1 bg-[var(--color-danger)] text-white rounded hover:opacity-90 disabled:opacity-50"
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--color-text-disabled)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Draft Modal */}
      {showDraftModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-[var(--color-text-primary)]">
              Draft New Public Notice
            </h2>
            {createMutation.isError && (
              <div role="alert" className="p-3 text-xs text-[var(--color-danger)] bg-[var(--color-danger-subtle)] rounded-lg border border-[var(--color-danger)]">
                {createMutation.error instanceof Error ? createMutation.error.message : 'Failed to draft notice'}
              </div>
            )}
            <form onSubmit={handleCreateDraft} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-secondary)] uppercase mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  placeholder="e.g. Heightened Foot Patrols in Matero Market"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full text-sm rounded-lg border border-[var(--color-border)] p-2.5 focus:border-[var(--color-border-focus)] focus:outline-none"
                />
                <p className="mt-1 text-right text-[11px] text-slate-500">{title.length}/160</p>
              </div>

                <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--color-text-secondary)] uppercase mb-1">
                    Lusaka Area
                  </label>
                  <select
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full text-sm rounded-lg border border-[var(--color-border)] p-2.5 bg-white focus:border-[var(--color-border-focus)] focus:outline-none"
                  >
                    {lusakaAreas.map((ar) => (
                      <option key={ar} value={ar}>
                        {ar}
                      </option>
                    ))}
                  </select>
                </div>

              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-secondary)] uppercase mb-1">
                  Notice Details
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={2000}
                  placeholder="Explain the safety notice clearly with instructions or contact info..."
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="w-full text-sm rounded-lg border border-[var(--color-border)] p-2.5 focus:border-[var(--color-border-focus)] focus:outline-none"
                />
                <p className="mt-1 text-right text-[11px] text-slate-500">{body.length}/2000</p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs text-slate-600">
                Author: <strong>{currentOfficer.name}</strong> ({currentOfficer.email}). This draft will enter "Pending Supervisor Approval" and cannot be approved by yourself.
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDraftModal(false)}
                  className="text-xs font-semibold px-4 py-2 border border-[var(--color-border)] rounded-lg hover:bg-[var(--color-bg-subtle)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="text-xs font-semibold px-4 py-2 bg-[var(--color-brand-primary)] text-white rounded-lg hover:bg-[var(--color-brand-primary-hover)] disabled:opacity-50"
                >
                  {createMutation.isPending ? 'Submitting…' : 'Submit for Supervisor Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
