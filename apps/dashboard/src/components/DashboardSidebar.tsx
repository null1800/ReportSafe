import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import type { Officer } from '../lib/api';

interface DashboardSidebarProps {
  officer: Officer;
  onLogout: () => void;
  onNavigate?: () => void;
  isMobile?: boolean;
}

interface NavGroup {
  title: string;
  links: {
    to: string;
    label: string;
    icon: string;
    security?: boolean;
    badge?: string;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'OPERATIONS',
    links: [
      { to: '/', label: 'Operations Overview', icon: 'overview' },
      { to: '/inbox', label: 'Case Inbox', icon: 'inbox' },
      { to: '/map', label: 'Incident Map', icon: 'map' },
    ],
  },
  {
    title: 'PUBLIC SAFETY',
    links: [
      { to: '/alerts', label: 'Public Notices', icon: 'notice' },
    ],
  },
  {
    title: 'OVERSIGHT',
    links: [
      { to: '/audit', label: 'Audit Trail', icon: 'audit' },
      { to: '/security', label: 'Security & 2FA', icon: 'security', security: true },
    ],
  },
];

function NavIcon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    overview: (
      <>
        <rect width="7" height="9" x="3" y="3" rx="1" />
        <rect width="7" height="5" x="14" y="3" rx="1" />
        <rect width="7" height="9" x="14" y="12" rx="1" />
        <rect width="7" height="5" x="3" y="16" rx="1" />
      </>
    ),
    inbox: (
      <>
        <path d="M4 5.5h16v13H4z" />
        <path d="M4 13h4l1.5 2h5L16 13h4" />
      </>
    ),
    map: (
      <>
        <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3z" />
        <path d="M9 3v15m6-12v15" />
      </>
    ),
    notice: (
      <>
        <path d="M4 14V9a2 2 0 0 1 2-2h3l8-3v15l-8-3H6a2 2 0 0 1-2-2Z" />
        <path d="m9 16 1.5 5h3L12 17m11-8a5 5 0 0 1 0 6" />
      </>
    ),
    audit: (
      <>
        <path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.5" />
        <path d="M4 4v4.5h4.5M12 7v5l3 2" />
      </>
    ),
    security: (
      <>
        <path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

export default function DashboardSidebar({
  officer,
  onLogout,
  onNavigate,
  isMobile = false,
}: DashboardSidebarProps) {
  return (
    <div className="flex h-full flex-col justify-between overflow-y-auto dashboard-scrollbar bg-[var(--surface-1)] text-[var(--text-primary)]">
      {/* Sidebar Header */}
      <div>
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-lg bg-[var(--brand)] text-white shadow-sm">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2">
                <path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6l-7-3Z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-sm tracking-tight text-[var(--text-primary)]">ReportSafe</span>
                <span className="rounded bg-[var(--brand-light)] px-1.5 py-0.2 text-[9px] font-bold text-[var(--brand-ink)] uppercase">
                  {officer.role || 'Officer'}
                </span>
              </div>
              <p className="font-mono text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
                LUSAKA COMMAND
              </p>
            </div>
          </div>
        </div>

        {/* Categorized Navigation */}
        <nav aria-label="Sidebar navigation" className="space-y-5 px-3 py-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.links.map((link) => (
                  <NavLink
                    key={link.to}
                    to={link.to}
                    end={link.to === '/'}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `group flex min-h-[38px] items-center justify-between rounded-md px-3 py-2 text-xs transition-all ${
                        isActive
                          ? 'border-l-2 border-[var(--brand)] bg-[var(--brand-light)] font-semibold text-[var(--brand-ink)]'
                          : 'border-l-2 border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-2.5">
                          <span
                            className={
                              isActive
                                ? 'text-[var(--brand)]'
                                : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                            }
                          >
                            <NavIcon name={link.icon} />
                          </span>
                          <span>{link.label}</span>
                        </span>

                        {link.security && !officer.hasTotp && (
                          <span
                            className="flex h-2 w-2 rounded-full bg-amber-500 ring-2 ring-amber-200 dark:ring-amber-900"
                            title="2FA setup recommended"
                            aria-label="2FA not configured warning"
                          />
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Sidebar Footer */}
      <div className="border-t border-[var(--border)] bg-[var(--surface-2)]/60 p-3.5 space-y-3">
        {/* Station Context Pill */}
        <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-1)] p-2.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Assigned Station
            </span>
            <span className="flex h-1.5 w-1.5 rounded-full bg-[var(--success-dot)]" aria-hidden="true" />
          </div>
          <p className="mt-0.5 truncate text-xs font-bold text-[var(--text-primary)]">
            {officer.station || 'Lusaka Central Station'}
          </p>
          <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
            Location view: Area-level aggregate
          </p>
        </div>

        {/* Sign Out Trigger */}
        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-200/50 dark:border-red-900/30 bg-[var(--surface-1)] py-2 px-3 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          Sign Out Console
        </button>
      </div>
    </div>
  );
}
