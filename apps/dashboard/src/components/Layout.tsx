import { useState, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { clearToken, getCurrentOfficer, isAuthenticated, officerClient } from '../lib/api';
import { queryClient } from '../lib/queryClient';
import DashboardSidebar from './DashboardSidebar';
import DashboardTopNavbar from './DashboardTopNavbar';

export default function Layout() {
  const navigate = useNavigate();
  const [officer, setOfficer] = useState(getCurrentOfficer);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);

  // Anti-flicker session hydration check
  useEffect(() => {
    if (!isAuthenticated()) {
      navigate('/login', { replace: true });
    } else {
      setOfficer(getCurrentOfficer());
      setIsHydrated(true);
    }
  }, [navigate]);

  // Handle escape key to close mobile drawer
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && mobileNavOpen) {
        setMobileNavOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileNavOpen]);

  async function handleLogout() {
    try {
      await officerClient.logout();
    } catch {
      // Best-effort server-side revocation; always clear local state regardless
    }
    clearToken();
    queryClient.clear();
    navigate('/login', { replace: true });
  }

  if (!isHydrated) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--surface-0)] text-[var(--text-secondary)]">
        <div className="flex flex-col items-center gap-3">
          <svg className="h-8 w-8 animate-spin text-[var(--brand)]" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
          </svg>
          <p className="text-xs font-semibold tracking-wide uppercase text-[var(--text-muted)]">
            Hydrating Secure Console...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[var(--surface-0)] font-sans antialiased text-[var(--text-primary)]">
      {/* Skip to Main Content Accessibility Link */}
      <a
        href="#dashboard-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 z-50 px-4 py-2 bg-[var(--brand)] text-white font-semibold rounded-lg shadow-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--brand)]"
      >
        Skip to main content
      </a>

      {/* Desktop Sticky Sidebar */}
      <aside
        aria-label="Desktop Navigation"
        className="sticky top-0 hidden h-screen w-60 shrink-0 border-r border-[var(--border)] bg-[var(--surface-1)] lg:flex lg:flex-col"
      >
        <DashboardSidebar officer={officer} onLogout={handleLogout} />
      </aside>

      {/* Mobile Off-Canvas Drawer */}
      {mobileNavOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          className="fixed inset-0 z-50 flex bg-slate-950/50 backdrop-blur-xs lg:hidden animate-in fade-in-50"
          onClick={() => setMobileNavOpen(false)}
        >
          <div
            className="relative flex h-full w-72 max-w-[80vw] flex-col bg-[var(--surface-1)] shadow-2xl animate-in slide-in-from-left duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                ReportSafe Mobile Menu
              </span>
              <button
                type="button"
                aria-label="Close navigation drawer"
                onClick={() => setMobileNavOpen(false)}
                className="grid h-8 w-8 place-items-center rounded-md border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <DashboardSidebar
                officer={officer}
                onLogout={handleLogout}
                onNavigate={() => setMobileNavOpen(false)}
                isMobile
              />
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardTopNavbar
          officer={officer}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onLogout={handleLogout}
        />

        <main
          id="dashboard-content"
          tabIndex={-1}
          className="w-full min-w-0 flex-1 outline-none"
        >
          <div className="p-4 md:p-6 max-w-7xl mx-auto w-full space-y-5">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
