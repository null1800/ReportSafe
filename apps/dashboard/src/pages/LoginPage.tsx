import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { officerClient, saveToken, saveLoginOfficer } from '../lib/api';
import ReportSafeLogo from '../components/ReportSafeLogo';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [totpRequired, setTotpRequired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError(null);
    try {
      const result = await officerClient.login(
        email.trim().toLowerCase(),
        password,
        totpRequired ? totpCode.trim() : undefined
      );
      saveToken(result.token);
      saveLoginOfficer(result.officer);
      const destinations: Record<string, string> = {
        SYSTEM_ADMIN: '/overview',
        PROVINCIAL_COMMANDER: '/overview',
        DISTRICT_COMMANDER: '/overview',
        STATION_SUPERVISOR: '/inbox',
        INVESTIGATING_OFFICER: '/inbox',
        AUDITOR: '/audit',
        admin: '/overview',
        supervisor: '/inbox',
        officer: '/inbox',
      };
      navigate(destinations[result.officer.role] ?? '/overview');
    } catch (err: unknown) {
      if (err instanceof Error && (err.message.includes('Two-factor authentication code') || (err as any).code === 'TOTP_REQUIRED')) {
        setTotpRequired(true);
        setError('Please enter the 6-digit code from your authenticator app.');
      } else {
        setError(err instanceof Error ? err.message : 'Authentication failed. Please check your credentials.');
      }
    } finally { setLoading(false); }
  }

  const inputClass = 'block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-blue-600 focus:outline-none focus:ring-4 focus:ring-blue-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-400 dark:focus:ring-blue-950';

  return (
    <main className="grid min-h-dvh place-items-center bg-slate-50 px-4 py-5 text-slate-900 sm:px-6 sm:py-6 dark:bg-slate-950 dark:text-slate-100">
      <div className="w-full max-w-[440px]">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_12px_40px_-24px_rgba(15,23,42,0.28)] sm:p-7 dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_16px_50px_-24px_rgba(0,0,0,0.8)]">
          <div className="mb-3 flex w-full justify-center"><ReportSafeLogo /></div>
          <div className="mb-5 text-center">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">Sign in</h1>
            <p className="mt-1 text-sm leading-5 text-slate-600 dark:text-slate-300">Authorized For Zambia Police Service</p>
          </div>

          {error && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm leading-5 text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">{error}</div>}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Email</span>
              <input type="email" required autoComplete="email" disabled={totpRequired} placeholder="name@reportsafe.zm" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">Password</span>
              <input type="password" required autoComplete="current-password" disabled={totpRequired} placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
            </label>
            {totpRequired && (
              <label className="block space-y-1.5 animate-in fade-in">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">2FA Authenticator Code</span>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={6}
                  inputMode="numeric"
                  pattern="\d{6}"
                  placeholder="123456"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  className={inputClass}
                />
              </label>
            )}
            <button type="submit" disabled={loading || !email.includes('@') || !password || (totpRequired && totpCode.length !== 6)} className="flex w-full items-center justify-center rounded-lg bg-blue-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50">
              {loading ? 'Signing in…' : totpRequired ? 'Verify & Sign in' : 'Sign in securely'}
            </button>
            {totpRequired && (
              <button
                type="button"
                onClick={() => {
                  setTotpRequired(false);
                  setTotpCode('');
                  setError(null);
                }}
                className="w-full text-center text-xs text-blue-600 hover:underline dark:text-blue-400 mt-2"
              >
                Back to email & password
              </button>
            )}
          </form>

          <p className="mt-4 text-center text-xs leading-5 text-slate-500 dark:text-slate-400">Need help signing in? Contact your supervisor.</p>

        </section>
      </div>
    </main>
  );
}
