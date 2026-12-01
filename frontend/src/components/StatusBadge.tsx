import React from 'react';

interface StatusBadgeProps {
  status: string;
  label?: string;
}

const STYLES: Record<string, string> = {
  verified: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  extracted: 'bg-sky-50 text-sky-700 border-sky-200',
  pending_review: 'bg-amber-50 text-amber-700 border-amber-200',
  needs_clarification: 'bg-amber-50 text-amber-700 border-amber-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  reported: 'bg-slate-100 text-slate-700 border-slate-200',
  derived: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  bank_only: 'bg-slate-100 text-slate-700 border-slate-200',
  consolidated: 'bg-violet-50 text-violet-700 border-violet-200',
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const cls = STYLES[status] ?? 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-wide uppercase ${cls}`}
    >
      {label ?? status.replaceAll('_', ' ')}
    </span>
  );
}
