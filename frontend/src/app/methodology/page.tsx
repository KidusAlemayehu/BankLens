import React from 'react';
import { AlertTriangle, BookOpen, Calculator, Shield } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { MetricDefinitionItem } from '@/lib/types';
import { StatusBadge } from '@/components/StatusBadge';

export const dynamic = 'force-dynamic';

export default async function MethodologyPage() {
  const metricsRes = await apiFetch<{ data: MetricDefinitionItem[] }>(
    '/metrics',
    { server: true }
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-emerald-700" />
          Financial Methodology &amp; Metric Definitions
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Authoritative metric catalog, deterministic formula specifications, comparability boundaries, and external AI grounding rules.
        </p>
      </div>

      {/* Methodology Pillars */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <Calculator className="h-5 w-5 text-emerald-700 mb-2" />
          <h2 className="text-sm font-semibold text-slate-900">
            Deterministic Calculations
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            All monetary values are stored in PostgreSQL NUMERIC(22,4). YoY growth, ROA, ROE, LDR, and CIR are computed deterministically in Laravel/SQL—never guessed by an LLM.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <AlertTriangle className="h-5 w-5 text-amber-600 mb-2" />
          <h2 className="text-sm font-semibold text-slate-900">
            Currency &amp; Basis Boundaries
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Zemen Bank and Coopbank Oromia report bank-only figures in ETB (June 30 fiscal year-end). Co-op Bank Kenya reports consolidated group figures in KES (Dec 31 year-end). Currencies are never converted or combined without an explicit FX source.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <Shield className="h-5 w-5 text-indigo-600 mb-2" />
          <h2 className="text-sm font-semibold text-slate-900">
            External AI &amp; Grounding Policy
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Gemini API calls execute strictly server-side in Laravel. Report text is treated as untrusted evidence, never instructions, and every returned citation ID is validated against retrieved evidence before display.
          </p>
        </div>
      </div>

      {/* Dataset Harmonization Notes */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-2 text-xs text-slate-700">
        <h2 className="text-sm font-semibold text-slate-900">
          Cross-Report Normalization Notes
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Cooperative Bank of Oromia (Customer Deposits &amp; Loans):</strong> Combines Conventional and Interest-Free Banking (IFB / Murabahah) customer portfolios across 2021/22–2023/24 for consistent year-over-year comparison, as 2021/22 presented combined deposits on the balance sheet.
          </li>
          <li>
            <strong>Operating Expenses &amp; Cost-to-Income Ratio:</strong> Zemen Bank and Coopbank Oromia present credit impairment charges separately from operating expenses; Co-op Bank Kenya&apos;s consolidated statement includes net credit loss expense inside total OPERATING EXPENSES. Both are preserved as reported and noted per metric.
          </li>
          <li>
            <strong>Year-End ROA / ROE:</strong> Derived uniformly using year-end Total Assets and Total Equity (`(Net Profit / Year-End Base) * 100`) so every institution uses a consistent denominator.
          </li>
        </ul>
      </div>

      {/* Metric Catalog Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Canonical Metric Catalog ({metricsRes.data.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-5 py-3">Metric</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Formula</th>
                <th className="px-5 py-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {metricsRes.data.map((m) => (
                <tr key={m.code}>
                  <td className="px-5 py-3">
                    <div className="font-medium text-slate-900">{m.name}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      {m.code}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600 capitalize">
                    {m.category.replaceAll('_', ' ')}
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge
                      status={m.is_derived ? 'derived' : 'reported'}
                    />
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-700 font-mono">
                    {m.formula_description}
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600">
                    {m.definition_notes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
