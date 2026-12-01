'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  Building2,
  FileText,
  GitCompareArrows,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageSquareText,
  ShieldCheck,
} from 'lucide-react';
import { AuthProvider, useAuth } from '@/components/AuthContext';
import { SignInModal } from '@/components/SignInModal';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/banks', label: 'Banks', icon: Building2 },
  { href: '/compare', label: 'Compare', icon: GitCompareArrows },
  { href: '/reports', label: 'Reports', icon: FileText },
  { href: '/assistant', label: 'Assistant', icon: MessageSquareText },
  { href: '/methodology', label: 'Methodology', icon: BookOpen },
];

function ShellFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, setLoginModalOpen, logout } = useAuth();

  return (
    <div className="min-h-screen bg-[#F7FAF9] text-[#172B2A] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#DFE7E3] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 rounded-md py-0.5 text-[#172B2A]"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DFE7E3] bg-[#E7EFEC] text-[#0D9488]">
              <BarChart3 className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <div>
              <div className="text-[15px] font-semibold tracking-tight leading-none text-[#172B2A]">
                BankLens
              </div>
              <div className="mt-0.5 text-[11px] text-[#64748B] leading-none">
                Financial Intelligence
              </div>
            </div>
          </Link>

          <nav
            className="hidden md:flex items-center gap-1"
            aria-label="Main navigation"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-[#E7EFEC] text-[#0F766E]'
                      : 'text-[#64748B] hover:bg-[#F7FAF9] hover:text-[#172B2A]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      active ? 'text-[#0D9488]' : 'text-[#94A3B8]'
                    }`}
                    strokeWidth={1.75}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-[#DFE7E3] bg-[#F7FAF9] px-2.5 py-1 text-xs">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" strokeWidth={1.75} />
                  <span className="font-medium text-[#172B2A]">{user.name}</span>
                  <span className="rounded bg-[#E7EFEC] px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[#0F766E]">
                    {user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DFE7E3] bg-white px-2.5 py-1.5 text-xs font-medium text-[#64748B] transition-colors hover:bg-[#F7FAF9] hover:text-[#172B2A]"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Sign out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setLoginModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFE7E3] bg-white px-3 py-1.5 text-xs font-medium text-[#172B2A] transition-colors hover:border-[#0D9488]/40 hover:bg-[#F7FAF9]"
              >
                <LogIn className="h-3.5 w-3.5 text-[#0D9488]" strokeWidth={1.75} />
                <span>Sign in</span>
              </button>
            )}
          </div>
        </div>

        <nav
          className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-[#DFE7E3] bg-[#F7FAF9] px-3 py-2"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#E7EFEC] text-[#0F766E]'
                    : 'text-[#64748B] hover:text-[#172B2A]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-[#DFE7E3] bg-white py-4 text-xs text-[#64748B]">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>
            BankLens — Deterministic Financial Analysis &amp; Source-Grounded Research
          </span>
          <span>
            All reported figures preserve original currency, unit scale, and reporting basis.
          </span>
        </div>
      </footer>

      <SignInModal />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <ShellFrame>{children}</ShellFrame>
    </AuthProvider>
  );
}
