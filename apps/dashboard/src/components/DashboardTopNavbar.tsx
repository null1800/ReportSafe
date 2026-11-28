import { useState, useEffect, useRef } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useIsFetching } from '@tanstack/react-query';
import type { Officer } from '../lib/api';

interface DashboardTopNavbarProps {
  officer: Officer;
  onOpenMobileNav: () => void;
  onLogout: () => void;
}

const ROUTE_METADATA: Record<string, { category: string; title: string }> = {
  '/': { category: 'OPERATIONS', title: 'Operations Overview' },
  '/inbox': { category: 'OPERATIONS', title: 'Case Management Inbox' },
  '/map': { category: 'OPERATIONS', title: 'District Incident Map' },
  '/alerts': { category: 'PUBLIC SAFETY', title: 'Public Safety Notices' },
  '/audit': { category: 'OVERSIGHT', title: 'Compliance Audit Trail' },
  '/security': { category: 'OVERSIGHT', title: 'Security & 2FA Credentials' },
};

export default function DashboardTopNavbar({
  officer,
  onOpenMobileNav,
  onLogout,
}: DashboardTopNavbarProps) {
  const location = useLocation();
  const isFetching = useIsFetching();
  const [profileOpen, setProfileOpen] = useState(false);
  const [copiedStation, setCopiedStation] = useState(false);
  const [isDark, setIsDark] = useState(() => {
    return document.documentElement.classList.contains('dark') ||
      localStorage.getItem('theme') === 'dark' ||
      (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches);
  });
  const menuRef = useRef<HTMLDivElement>(null);

  // Sync theme
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDark]);

  // Handle click-outside for profile dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
    }
    if (profileOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [profileOpen]);

  // Derive breadcrumbs
  const routeMeta = ROUTE_METADATA[location.pathname] ||
    (location.pathname.startsWith('/reports/')
      ? { category: 'OPERATIONS', title: 'Case Detail & Triage' }
      : { category: 'CONSOLE', title: 'ReportSafe' });

  // Handle copy station action
  function handleCopyStation() {
    const stationId = officer.station || 'Lusaka Central Station';
    navigator.clipboard.writeText(stationId);
    setCopiedStation(true);
    setTimeout(() => setCopiedStation(false), 2000);
  }

  const initials = (officer.name || 'Officer')
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 flex h-[68px] shrink-0 items-center justify-between border-b border-[var(--border)] bg-[var(--surface-1)] px-4 shadow-sm md:px-7">
      {/* Left: Mobile hamburger + Dynamic Breadcrumbs */}
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <button
          type="button"
          aria-label="Open navigation menu"
          onClick={onOpenMobileNav}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface-1)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] lg:hidden"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>

        <div className="min-w-0 border-l border-[var(--border)] pl-3 sm:pl-4">
          <div className="mb-0.5 flex items-center gap-2">
            <span className="font-mono text-[9px] font-bold tracking-[0.16em] text-[var(--text-muted)] uppercase">
              {routeMeta.category}
            </span>
          </div>
          <h1 className="truncate text-sm font-semibold leading-tight tracking-tight text-[var(--text-primary)] sm:text-base">
            {routeMeta.title}
          </h1>
        </div>
      </div>

      {/* Right Action Cluster */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
        {/* Silent Background Sync Indicator */}
        {isFetching > 0 && (
          <div
            className="flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-1)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)]"
            title="Synchronizing updates in background"
          >
            <svg
              className="h-3 w-3 animate-spin text-[var(--brand)]"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
            </svg>
            <span className="hidden sm:inline text-[10px]">Syncing</span>
          </div>
        )}

        {/* Live Station Status Pill with Copy */}
        <button
          type="button"
          onClick={handleCopyStation}
          title="Click to copy assigned station"
          className="group relative hidden sm:flex min-h-9 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-1)] px-3 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-2)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
        >
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <span className="max-w-[140px] truncate text-[11px] font-medium text-[var(--text-primary)]">
            {officer.station || 'Lusaka Central'}
          </span>
          <span className="text-[10px] text-[var(--text-muted)] group-hover:text-[var(--text-primary)]">
            {copiedStation ? '✓ Copied' : '⧉'}
          </span>
        </button>

        {/* Theme Toggle Button */}
        <button
          type="button"
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          onClick={() => setIsDark((prev) => !prev)}
          className="grid h-9 w-9 place-items-center rounded-lg border border-[var(--border)] bg-[var(--surface-1)] text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
        >
          {isDark ? (
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="5" />
              <line x1="12" y1="1" x2="12" y2="3" />
              <line x1="12" y1="21" x2="12" y2="23" />
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
              <line x1="1" y1="12" x2="3" y2="12" />
              <line x1="21" y1="12" x2="23" y2="12" />
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
            </svg>
          ) : (
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
        </button>

        {/* User Profile Dropdown */}
        <div className="relative" ref={menuRef}>
          <button
            type="button"
            aria-expanded={profileOpen}
            aria-haspopup="true"
            aria-label="User profile menu"
            onClick={() => setProfileOpen((prev) => !prev)}
            className="flex min-h-9 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-1)] p-1 transition-colors hover:bg-[var(--surface-2)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)] sm:px-2.5 sm:py-1"
          >
            <div className="grid h-7 w-7 place-items-center rounded-full bg-[var(--brand)] text-[11px] font-bold text-white">
              {initials}
            </div>
            <div className="hidden text-left sm:block">
              <p className="max-w-[120px] truncate text-xs font-bold text-[var(--text-primary)]">
                {officer.name || 'Officer'}
              </p>
              <p className="text-[10px] text-[var(--text-muted)] capitalize">
                {officer.role}
              </p>
            </div>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className={`h-3 w-3 text-[var(--text-muted)] transition-transform duration-150 ${profileOpen ? 'rotate-180' : ''}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {profileOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-64 origin-top-right rounded-xl border border-[var(--border)] bg-[var(--surface-1)] p-2 shadow-lg ring-1 ring-black/5 dark:ring-white/10 z-50 animate-in fade-in-50 zoom-in-95"
            >
              <div className="border-b border-[var(--border)] px-3 py-2.5">
                <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                  {officer.name}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] truncate">
                  {officer.email || 'officer@reportsafe.gov.zm'}
                </p>
                <div className="mt-2 flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-[var(--text-muted)]">Station:</span>
                  <span className="font-mono font-bold text-[var(--text-primary)] truncate max-w-[130px]">
                    {officer.station || 'Central Command'}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-[var(--text-muted)]">2FA Authentication:</span>
                  <span className={`font-bold ${officer.hasTotp ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    {officer.hasTotp ? 'Verified' : 'Unconfigured'}
                  </span>
                </div>
              </div>

              <div className="py-1">
                <Link
                  to="/security"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 text-[var(--text-muted)]" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  Security & 2FA Settings
                </Link>

                <Link
                  to="/audit"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)] transition-colors"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 text-[var(--text-muted)]" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  Station Audit Log
                </Link>
              </div>

              <div className="border-t border-[var(--border)] pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onLogout();
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
