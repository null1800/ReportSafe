import React, { useState, useEffect } from 'react';
import { officerClient, getCurrentOfficer, updateOfficerTotpStatus, Officer } from '../lib/api';
import type { TotpSetupResponse } from '@reportsafe/api-client';
import PageHeader from '../components/PageHeader';

export default function SecurityPage() {
  const [officer, setOfficer] = useState<Officer>(getCurrentOfficer());
  const [hasTotp, setHasTotp] = useState<boolean>(officer.hasTotp ?? false);
  const [loadingProfile, setLoadingProfile] = useState(true);

  // Enrollment state
  const [isEnrolling, setIsEnrolling] = useState(false);
  const [setupData, setSetupData] = useState<TotpSetupResponse | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [enrollSuccess, setEnrollSuccess] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  // Disable state
  const [isDisabling, setIsDisabling] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [disableSubmitting, setDisableSubmitting] = useState(false);
  const [disableError, setDisableError] = useState<string | null>(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  async function fetchProfile() {
    setLoadingProfile(true);
    try {
      const res = await officerClient.getProfile();
      setOfficer(res.officer);
      setHasTotp(res.officer.hasTotp);
      updateOfficerTotpStatus(res.officer.hasTotp);
    } catch {
      // Keep local session info on error
    } finally {
      setLoadingProfile(false);
    }
  }

  async function handleStartSetup() {
    setEnrollError(null);
    setEnrollSuccess(false);
    setTotpCode('');
    setSubmitting(true);
    try {
      const data = await officerClient.setup2fa();
      setSetupData(data);
      setIsEnrolling(true);
    } catch (err: unknown) {
      setEnrollError(err instanceof Error ? err.message : 'Failed to generate 2FA credentials');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!setupData || totpCode.trim().length !== 6) return;

    setEnrollError(null);
    setSubmitting(true);
    try {
      await officerClient.verify2fa({
        totpCode: totpCode.trim(),
        setupToken: setupData.setupToken,
      });
      setEnrollSuccess(true);
      setHasTotp(true);
      updateOfficerTotpStatus(true);
    } catch (err: unknown) {
      setEnrollError(
        err instanceof Error ? err.message : 'Invalid verification code. Please check your authenticator and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDisable(e: React.FormEvent) {
    e.preventDefault();
    if (!disablePassword) return;

    setDisableError(null);
    setDisableSubmitting(true);
    try {
      await officerClient.disable2fa({
        password: disablePassword,
        totpCode: disableCode.trim() || undefined,
      });
      setHasTotp(false);
      updateOfficerTotpStatus(false);
      setIsDisabling(false);
      setDisablePassword('');
      setDisableCode('');
    } catch (err: unknown) {
      setDisableError(err instanceof Error ? err.message : 'Failed to disable two-factor authentication');
    } finally {
      setDisableSubmitting(false);
    }
  }

  function handleCopyKey() {
    if (!setupData?.secret) return;
    navigator.clipboard.writeText(setupData.secret);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2500);
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 py-4">
      <PageHeader
        eyebrow="Account / Security"
        title="Security & Authentication"
        description="Manage your account credentials and multi-factor authentication for ReportSafe."
      />

      {/* Account Info Card */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Official Service Account</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <span className="block text-xs font-medium text-slate-500 uppercase tracking-wider">Officer Name</span>
            <span className="mt-1 font-medium text-slate-900 block">{officer.name || 'Police Officer'}</span>
          </div>
          <div>
            <span className="block text-xs font-medium text-slate-500 uppercase tracking-wider">Service Email</span>
            <span className="mt-1 font-mono text-slate-900 block">{officer.email || '—'}</span>
          </div>
          <div>
            <span className="block text-xs font-medium text-slate-500 uppercase tracking-wider">Access Role</span>
            <span className="mt-1 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize bg-blue-50 text-blue-800">
              {officer.role || 'officer'}
            </span>
          </div>
        </div>
      </section>

      {/* Two-Factor Authentication Status Card */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-start gap-4">
            <div className={`p-3 rounded-xl ${hasTotp ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M10.5 1.5H8.25A2.25 2.25 0 0 0 6 3.75v16.5a2.25 2.25 0 0 0 2.25 2.25h7.5A2.25 2.25 0 0 0 18 20.25V3.75a2.25 2.25 0 0 0-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3"
                />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900">Authenticator App (TOTP)</h3>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                    hasTotp ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {hasTotp ? 'Enrolled & Active' : 'Not Configured'}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                Generate secure 6-digit one-time verification codes using apps like Google Authenticator, Microsoft
                Authenticator, 1Password, or Apple Passwords.
              </p>
            </div>
          </div>

          <div>
            {!hasTotp && !isEnrolling && (
              <button
                onClick={handleStartSetup}
                disabled={loadingProfile || submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 disabled:opacity-50 transition"
              >
                {submitting ? 'Preparing…' : 'Set Up Authenticator'}
              </button>
            )}

            {hasTotp && !isDisabling && (
              <div className="flex items-center gap-3">
                <button
                  onClick={handleStartSetup}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  Reconfigure
                </button>
                <button
                  onClick={() => setIsDisabling(true)}
                  className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition"
                >
                  Disable
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Enrollment Stepper / Form */}
        {isEnrolling && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-6 space-y-6">
            {!enrollSuccess ? (
              <>
                <div className="flex items-center justify-between border-b border-blue-100 pb-3">
                  <h4 className="text-sm font-bold uppercase tracking-wider text-blue-900">
                    Step 1 of 2: Scan QR Code & Pair Device
                  </h4>
                  <button
                    onClick={() => {
                      setIsEnrolling(false);
                      setSetupData(null);
                    }}
                    className="text-xs text-slate-500 hover:text-slate-700 font-medium"
                  >
                    Cancel
                  </button>
                </div>

                {enrollError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                    {enrollError}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                  {/* QR Code Presentation */}
                  <div className="flex flex-col items-center bg-white p-5 rounded-xl border border-slate-200 shadow-sm text-center">
                    {setupData?.qrCodeDataUrl ? (
                      <img
                        src={setupData.qrCodeDataUrl}
                        alt="TOTP Enrollment QR Code"
                        className="w-48 h-48 rounded-lg shadow-inner"
                      />
                    ) : (
                      <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-400">
                        Generating QR…
                      </div>
                    )}
                    <span className="mt-3 text-xs text-slate-500 font-medium">
                      Scan with your authenticator mobile app
                    </span>
                  </div>

                  {/* Manual Key & Verification Form */}
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                        Cannot scan? Enter setup key manually:
                      </p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <code className="block flex-1 bg-white border border-slate-200 px-3 py-2 rounded-lg font-mono text-xs text-slate-800 tracking-wider break-all select-all">
                          {setupData?.secret}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyKey}
                          className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 transition shrink-0"
                        >
                          {copiedKey ? '✓ Copied' : 'Copy'}
                        </button>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Account: <strong className="text-slate-700">{officer.email}</strong> · Type: Time-based (TOTP)
                      </p>
                    </div>

                    <form onSubmit={handleVerify} className="space-y-3 pt-2">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                          Step 2: Enter 6-digit verification code
                        </span>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]{6}"
                          maxLength={6}
                          required
                          autoFocus
                          placeholder="000000"
                          value={totpCode}
                          onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          className="block w-full text-center tracking-[0.3em] font-mono text-xl py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 focus:outline-none"
                        />
                      </label>

                      <button
                        type="submit"
                        disabled={submitting || totpCode.length !== 6}
                        className="w-full inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 disabled:opacity-50 transition"
                      >
                        {submitting ? 'Verifying…' : 'Confirm & Activate 2FA'}
                      </button>
                    </form>
                  </div>
                </div>
              </>
            ) : (
              /* Success confirmation */
              <div className="text-center py-6 space-y-4">
                <div className="mx-auto w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" strokeWidth="2" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                  </svg>
                </div>
                <div>
                  <h4 className="text-lg font-bold text-slate-900">Two-Factor Authentication is Active!</h4>
                  <p className="mt-1 text-sm text-slate-600 max-w-md mx-auto">
                    Your authenticator app has been verified and enrolled. When signing in with your email and password,
                    you will now be prompted for your 6-digit code.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsEnrolling(false);
                    setSetupData(null);
                  }}
                  className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition"
                >
                  Return to Security
                </button>
              </div>
            )}
          </div>
        )}

        {/* Disable Confirmation Modal/Inline Form */}
        {isDisabling && (
          <div className="rounded-xl border border-red-200 bg-red-50/40 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-red-100 pb-3">
              <h4 className="text-sm font-bold text-red-900">Disable Two-Factor Authentication</h4>
              <button
                onClick={() => {
                  setIsDisabling(false);
                  setDisableError(null);
                }}
                className="text-xs text-slate-500 hover:text-slate-700 font-medium"
              >
                Cancel
              </button>
            </div>

            <p className="text-sm text-slate-600">
              Disabling multi-factor authentication weakens account protection. To confirm this action, please enter
              your current account password.
            </p>

            {disableError && (
              <div className="rounded-lg border border-red-200 bg-red-100 p-3 text-sm text-red-900">
                {disableError}
              </div>
            )}

            <form onSubmit={handleDisable} className="space-y-4 max-w-md">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Account Password</span>
                <input
                  type="password"
                  required
                  placeholder="Enter your current password"
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                  className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-red-600 focus:ring-4 focus:ring-red-100 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">
                  Current Authenticator Code <span className="font-normal text-slate-500">(Optional confirmation)</span>
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="6-digit code"
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="block w-full font-mono text-sm rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-slate-900 focus:border-red-600 focus:ring-4 focus:ring-red-100 focus:outline-none"
                />
              </label>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={disableSubmitting || !disablePassword}
                  className="inline-flex items-center justify-center rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-600 focus:ring-offset-2 disabled:opacity-50 transition"
                >
                  {disableSubmitting ? 'Disabling…' : 'Confirm & Disable 2FA'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsDisabling(false)}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  Keep 2FA
                </button>
              </div>
            </form>
          </div>
        )}
      </section>

      {/* Security Guidance Card */}
      <section className="bg-slate-100/60 rounded-xl border border-slate-200 p-5 text-xs text-slate-600 space-y-2">
        <h4 className="font-semibold text-slate-800 uppercase tracking-wider">Service Security Guidelines</h4>
        <ul className="list-disc list-inside space-y-1 text-slate-600 leading-5">
          <li>Never share your authenticator codes or manual secret keys with anyone.</li>
          <li>ReportSafe technical staff will never ask for your 6-digit TOTP code.</li>
          <li>If you lose access to your authenticator device, contact your station supervisor for identity verification.</li>
        </ul>
      </section>
    </div>
  );
}
