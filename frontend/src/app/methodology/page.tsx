import React from 'react';
import { apiFetch } from '@/lib/api';
import { MetricDefinitionItem } from '@/lib/types';
import { StatusBadge } from '@/components/StatusBadge';
import { Card, PageHeader } from '@/components/ui/Primitives';

export const dynamic = 'force-dynamic';

export default async function MethodologyPage() {
  const metricsRes = await apiFetch<{ data: MetricDefinitionItem[] }>(
    '/metrics',
    { server: true }
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="Financial Methodology & Metric Definitions"
        description="Authoritative metric catalog, deterministic formula specifications, comparability boundaries, and external AI grounding rules."
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-[#172B2A]">
            Deterministic Calculations
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
            All monetary values are stored in PostgreSQL NUMERIC(22,4). YoY
            growth, ROA, ROE, LDR, and CIR are computed deterministically in
            Laravel/SQL—never estimated by an LLM.
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-[#172B2A]">
            Currency &amp; Basis Boundaries
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
            Zemen Bank and Coopbank Oromia report bank-only figures in ETB (June
            30 fiscal year-end). Co-op Bank Kenya reports consolidated group
            figures in KES (Dec 31 year-end). Currencies are never converted
            without an explicit verified FX source.
          </p>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold text-[#172B2A]">
            External AI &amp; Grounding Policy
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-[#64748B]">
            Gemini API calls execute strictly server-side in Laravel. Extracted
            report text is treated as untrusted evidence, never instructions,
            and every returned citation ID is validated against retrieved
            evidence before display.
          </p>
        </Card>
      </div>

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-[#172B2A]">
          Cross-Report Normalization Notes
        </h2>
        <ul className="mt-3 list-disc pl-5 space-y-2 text-xs leading-relaxed text-[#64748B]">
          <li>
            <strong className="font-medium text-[#172B2A]">
              Cooperative Bank of Oromia (Deposits &amp; Loans):
            </strong>{' '}
            Combines Conventional and Interest-Free Banking (IFB / Murabahah)
            customer portfolios across 2021/22–2023/24 for consistent
            year-over-year comparison, as 2021/22 presented combined customer
            deposits on the balance sheet.
          </li>
          <li>
            <strong className="font-medium text-[#172B2A]">
              Operating Expenses &amp; Cost-to-Income Ratio:
            </strong>{' '}
            Zemen Bank and Coopbank Oromia present credit impairment charges
            separately below Total Operating Income; Co-op Bank Kenya&apos;s
            consolidated statement includes net credit loss expense inside
            total OPERATING EXPENSES. Both are preserved as reported and noted
            per metric.
          </li>
          <li>
            <strong className="font-medium text-[#172B2A]">
              Year-End ROA / ROE:
            </strong>{' '}
            Derived uniformly using year-end Total Assets and Total Equity
            (`(Net Profit / Year-End Base) * 100`) so every institution uses a
            consistent denominator.
          </li>
        </ul>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-[#DFE7E3] px-5 py-4">
          <h2 className="text-base font-semibold text-[#172B2A]">
            Canonical Metric Catalog ({metricsRes.data.length})
          </h2>
        </div>
        <div className="overflow-x-auto max-h-[600px]">
          <table className="min-w-full divide-y divide-[#DFE7E3] text-sm">
            <thead className="sticky top-0 z-10 bg-[#F7FAF9] text-left text-xs font-medium text-[#64748B]">
              <tr>
                <th className="px-5 py-3">Metric</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Type</th>
                <th className="px-5 py-3">Formula</th>
                <th className="px-5 py-3">Definition Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFE7E3] bg-white">
              {metricsRes.data.map((m) => (
                <tr key={m.code} className="hover:bg-[#F7FAF9] transition-colors">
                  <td className="px-5 py-3">
                    <div className="font-medium text-[#172B2A]">{m.name}</div>
                    <div className="font-mono text-[11px] text-[#64748B]">
                      {m.code}
                    </div>
                  </td>
                  <td className="px-5 py-3 text-xs text-[#64748B] capitalize">
                    {m.category.replaceAll('_', ' ')}
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge
                      status={m.is_derived ? 'derived' : 'reported'}
                    />
                  </td>
                  <td className="px-5 py-3 font-mono text-xs text-[#172B2A]">
                    {m.formula_description}
                  </td>
                  <td className="px-5 py-3 text-xs leading-relaxed text-[#64748B]">
                    {m.definition_notes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
