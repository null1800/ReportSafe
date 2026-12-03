import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Officer } from '../lib/api';

interface StationReadinessChecklistProps {
  officer: Officer;
  pendingTriageCount: number;
  openCasesCount: number;
}

export default function StationReadinessChecklist({
  officer,
  pendingTriageCount,
  openCasesCount,
}: StationReadinessChecklistProps) {
  const [collapsed, setCollapsed] = useState(false);

  const steps = [
    {
      id: 'station',
      title: 'Station Boundary Assignment',
      description: officer.station ? `Assigned to ${officer.station}` : 'Unassigned station',
      done: Boolean(officer.station),
      ctaLabel: 'View District Map',
      to: '/map',
    },
    {
      id: 'triage',
      title: 'Incoming Reports Triage',
      description: pendingTriageCount === 0 ? 'All incoming reports reviewed' : `${pendingTriageCount} new reports awaiting first review`,
      done: pendingTriageCount === 0,
      ctaLabel: 'Open Triage Queue',
      to: '/inbox?status=new',
    },
    {
      id: 'notices',
      title: 'Public Notices Oversight',
      description: 'Review station public safety broadcasts',
      done: true,
      ctaLabel: 'Review Notices',
      to: '/alerts',
    },
    {
      id: 'totp',
      title: officer.hasTotp ? 'Hardware / TOTP Authenticator active' : 'Hardware / TOTP Authenticator',
      description: officer.hasTotp ? 'TOTP authenticator active' : 'Authenticator setup recommended',
      done: Boolean(officer.hasTotp),
      ctaLabel: 'Security & 2FA',
      to: '/security',
    },
  ];

  const completedCount = steps.filter((s) => s.done).length;
  const progressPercent = Math.round((completedCount / steps.length) * 100);

  return (
    <div className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-1)] shadow-xs overflow-hidden">
      {/* Header Band */}
      <div className="flex items-center justify-between border-b border-[var(--border)]/70 bg-[var(--surface-2)]/40 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded bg-[var(--brand-light)] text-[var(--brand)] text-xs font-bold" aria-hidden="true">
            ✓
          </span>
          <div>
            <h3 className="text-xs font-bold text-[var(--text-primary)]">
              Station Readiness & Protocols
            </h3>
            <p className="text-[10px] text-[var(--text-muted)]">
              Operational compliance checklist
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[var(--surface-2)] border border-[var(--border)] px-2 py-0.5 text-xs font-bold text-[var(--text-primary)]">
            {completedCount} of {steps.length} done
          </span>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? 'Expand checklist' : 'Collapse checklist'}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            {collapsed ? '▼' : '▲'}
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-1 w-full bg-[var(--surface-2)]">
        <div
          className="h-full bg-[var(--brand)] transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Checklist Content */}
      {!collapsed && (
        <div className="divide-y divide-[var(--border)]/40 p-2">
          {steps.map((step) => (
            <div
              key={step.id}
              className="flex items-start justify-between gap-3 p-2.5 rounded-lg hover:bg-[var(--surface-2)]/40 transition-colors"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="mt-0.5">
                  {step.done ? (
                    <span className="grid h-4 w-4 place-items-center rounded-full bg-[var(--success-bg)] text-[var(--success-text)] text-[10px] font-bold">
                      ✓
                    </span>
                  ) : (
                    <span className="block h-4 w-4 rounded-full border-2 border-amber-500 bg-amber-50 dark:bg-amber-950/20" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className={`text-xs font-bold ${step.done ? 'text-[var(--text-primary)]' : 'text-amber-800 dark:text-amber-300'}`}>
                    {step.title}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {step.description}
                  </p>
                </div>
              </div>

              <Link
                to={step.to}
                className="shrink-0 text-[11px] font-bold text-[var(--brand)] hover:underline"
              >
                {step.ctaLabel} →
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* Footer Band */}
      <div className="flex items-center justify-between border-t border-[var(--border)]/70 bg-[var(--surface-2)]/30 px-4 py-2.5 text-[11px] text-[var(--text-muted)]">
        <span>Officer: {officer.name}</span>
        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
          ● Secure Session Verified
        </span>
      </div>
    </div>
  );
}
