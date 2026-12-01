'use client';

import React, { useState } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '@/components/AuthContext';

const DEMO_ACCOUNTS = [
  {
    label: 'Reviewer / Admin',
    email: 'reviewer@banklens.local',
    password: 'BankLensReview!2026',
    note: 'Upload, register banks, and verify metrics',
  },
  {
    label: 'Analyst (Uploader)',
    email: 'analyst@banklens.local',
    password: 'BankLensUpload!2026',
    note: 'Upload annual reports and confirm metadata',
  },
  {
    label: 'Viewer (Read-only)',
    email: 'viewer@banklens.local',
    password: 'BankLensView!2026',
    note: 'Inspect verified corpus only',
  },
];

export function SignInModal() {
  const { loginModalOpen, setLoginModalOpen, login, loading } = useAuth();
  const [email, setEmail] = useState('reviewer@banklens.local');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!loginModalOpen) {
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await login(email.trim(), password);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  }

  async function handleQuickSignIn(demoEmail: string, demoPassword: string) {
    setError(null);
    setEmail(demoEmail);
    setPassword(demoPassword);
    try {
      await login(demoEmail, demoPassword);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172B2A]/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-[#DFE7E3] bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DFE7E3] bg-[#E7EFEC] text-[#0D9488]">
              <KeyRound className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div>
              <h2
                id="signin-modal-title"
                className="text-base font-semibold text-[#172B2A]"
              >
                Sign in to BankLens
              </h2>
              <p className="text-xs text-[#64748B]">
                Authenticate to upload PDFs, register institutions, or verify metrics.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLoginModalOpen(false)}
            aria-label="Close sign-in dialog"
            className="rounded-md p-1 text-[#64748B] hover:bg-[#F7FAF9] hover:text-[#172B2A]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-medium text-[#172B2A]"
            >
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-2 text-sm text-[#172B2A] outline-none focus:border-[#0D9488]"
              placeholder="analyst@banklens.local"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-medium text-[#172B2A]"
            >
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#DFE7E3] bg-white px-3 py-2 text-sm text-[#172B2A] outline-none focus:border-[#0D9488]"
              placeholder="Enter password"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-[#DC2626]/30 bg-[#FEF2F2] px-3 py-2 text-xs text-[#DC2626]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0F766E] disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="mt-5 border-t border-[#DFE7E3] pt-4">
          <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" strokeWidth={1.75} />
            <span>Seeded Local Accounts</span>
          </div>
          <div className="mt-2.5 grid gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={loading}
                onClick={() => handleQuickSignIn(acc.email, acc.password)}
                className="flex items-center justify-between rounded-lg border border-[#DFE7E3] bg-[#F7FAF9] px-3 py-2 text-left transition-colors hover:border-[#0D9488]/40 hover:bg-[#E7EFEC]/60"
              >
                <div>
                  <div className="text-xs font-medium text-[#172B2A]">
                    {acc.label}
                  </div>
                  <div className="text-[11px] text-[#64748B]">{acc.note}</div>
                </div>
                <span className="text-[11px] font-medium text-[#0D9488]">
                  Use
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
