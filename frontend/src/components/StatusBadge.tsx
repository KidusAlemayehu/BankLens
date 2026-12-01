import React from 'react';

interface StatusBadgeProps {
  status: string;
  label?: string;
}

const STYLES: Record<string, string> = {
  verified: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  completed: 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]',
  indexed: 'bg-[#E6F4F2] text-[#0F766E] border-[#B2DFDB]',
  extracted: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  running: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  queued: 'bg-[#F7FAF9] text-[#64748B] border-[#DFE7E3]',
  pending_review: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  needs_clarification: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  rejected: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
  failed: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
  seeded: 'bg-[#E7EFEC] text-[#172B2A] border-[#DFE7E3]',
  user_uploaded: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  admin_uploaded: 'bg-[#E6F4F2] text-[#0F766E] border-[#B2DFDB]',
  reported: 'bg-[#E7EFEC] text-[#172B2A] border-[#DFE7E3]',
  derived: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  bank_only: 'bg-[#F7FAF9] text-[#64748B] border-[#DFE7E3]',
  consolidated: 'bg-[#E6F4F2] text-[#0F766E] border-[#B2DFDB]',
  numerical: 'bg-[#E6F4F2] text-[#0F766E] border-[#B2DFDB]',
  narrative: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  mixed: 'bg-[#E7EFEC] text-[#172B2A] border-[#DFE7E3]',
};

export function StatusBadge({ status, label }: StatusBadgeProps) {
  const cls =
    STYLES[status] ?? 'bg-[#F7FAF9] text-[#64748B] border-[#DFE7E3]';
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium tracking-wide uppercase ${cls}`}
    >
      {label ?? status.replaceAll('_', ' ')}
    </span>
  );
}
