import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 border-b border-[#DFE7E3] pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#172B2A] sm:text-[28px] sm:leading-tight">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 max-w-3xl text-sm text-[#64748B]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="shrink-0">{actions}</div>}
    </div>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-[10px] border border-[#DFE7E3] bg-white ${className}`}
    >
      {children}
    </div>
  );
}

export function NoticeBanner({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'warning' | 'positive' | 'negative';
  title?: string;
  children: React.ReactNode;
}) {
  const styles = {
    info: 'border-[#BFDBFE] bg-[#EFF6FF] text-[#172B2A]',
    warning: 'border-[#FDE68A] bg-[#FFFBEB] text-[#172B2A]',
    positive: 'border-[#BBF7D0] bg-[#F0FDF4] text-[#172B2A]',
    negative: 'border-[#FECACA] bg-[#FEF2F2] text-[#172B2A]',
  }[tone];

  const iconColor = {
    info: 'text-[#3B82F6]',
    warning: 'text-[#D97706]',
    positive: 'text-[#15803D]',
    negative: 'text-[#DC2626]',
  }[tone];

  const Icon =
    tone === 'warning' || tone === 'negative'
      ? AlertTriangle
      : tone === 'positive'
      ? CheckCircle2
      : Info;

  return (
    <div
      role="note"
      className={`flex items-start gap-3 rounded-[10px] border px-4 py-3 text-sm ${styles}`}
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} strokeWidth={1.75} />
      <div className="leading-relaxed">
        {title && <span className="font-semibold">{title} </span>}
        <span className="text-[#172B2A]">{children}</span>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="rounded-[10px] border border-dashed border-[#DFE7E3] bg-white px-6 py-12 text-center">
      <div className="text-sm font-medium text-[#172B2A]">{title}</div>
      {description && (
        <p className="mt-1 text-xs text-[#64748B]">{description}</p>
      )}
    </div>
  );
}
