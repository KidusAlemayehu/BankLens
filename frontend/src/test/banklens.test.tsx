import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OverviewClient } from '@/components/OverviewClient';
import { CompareClient } from '@/components/CompareClient';
import { AssistantClient } from '@/components/AssistantClient';
import { ReportViewerClient } from '@/components/ReportViewerClient';
import {
  AnnualReportItem,
  BankSummary,
  ComparisonPayload,
  DashboardOverviewPayload,
  MetricDefinitionItem,
  ReportPagePayload,
} from '@/lib/types';

// Mock next/navigation for Client Components
vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

// Mock Recharts ResponsiveContainer so jsdom renders cleanly without layout engine
vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="recharts-container" style={{ width: 600, height: 300 }}>
        {children}
      </div>
    ),
  };
});

const SAMPLE_BANKS: BankSummary[] = [
  {
    id: 1,
    slug: 'zemen-bank',
    name: 'Zemen Bank S.C.',
    short_name: 'Zemen Bank',
    country: 'Ethiopia',
    currency_code: 'ETB',
  },
  {
    id: 3,
    slug: 'coopbank-kenya',
    name: 'The Co-operative Bank of Kenya Limited',
    short_name: 'Co-op Bank Kenya',
    country: 'Kenya',
    currency_code: 'KES',
  },
];

const SAMPLE_DEFINITIONS: MetricDefinitionItem[] = [
  {
    id: 1,
    code: 'total_assets',
    name: 'Total Assets',
    category: 'balance_sheet',
    unit_type: 'currency',
    formula_description: 'Reported total assets',
    definition_notes: null,
    is_derived: false,
    higher_is_better: true,
    display_order: 1,
  },
];

const SAMPLE_OVERVIEW: DashboardOverviewPayload = {
  banks_count: 2,
  comparability: {
    comparable: false,
    currencies: ['ETB', 'KES'],
    bases: ['bank_only', 'consolidated'],
    reason: 'Different reporting currencies (ETB, KES).',
  },
  metric_definitions: SAMPLE_DEFINITIONS,
  series_by_bank: [
    {
      bank: SAMPLE_BANKS[0],
      periods: [
        {
          financial_year_label: '2023/24',
          period_start: '2023-07-01',
          period_end: '2024-06-30',
          currency_code: 'ETB',
          unit_scale: 'thousands',
          reporting_basis: 'bank_only',
          metrics: {
            total_assets: {
              value: 59200783,
              raw_value: '59200783.0000',
              unit_type: 'currency',
              currency_code: 'ETB',
              unit_scale: 'thousands',
              value_type: 'reported',
              verification_status: 'verified',
              evidence: [
                {
                  annual_report_id: 3,
                  page_number: 22,
                  table_name: 'Statement of Financial Position',
                  original_label: 'Total assets',
                  raw_value_text: '59,200,783',
                },
              ],
            },
            net_profit: {
              value: 2392430,
              raw_value: '2392430.0000',
              unit_type: 'currency',
              currency_code: 'ETB',
              unit_scale: 'thousands',
              value_type: 'reported',
              verification_status: 'verified',
              evidence: [],
            },
            roa_pct: {
              value: 4.04,
              raw_value: '4.0400',
              unit_type: 'percentage',
              currency_code: 'ETB',
              unit_scale: 'percentage',
              value_type: 'derived',
              verification_status: 'verified',
              evidence: [],
            },
          },
          derived_calculations: {
            assets_yoy_growth_pct: {
              value: 23.89,
              formula: '((current - previous) / previous) * 100',
              status: 'ok',
            },
          },
        },
      ],
    },
    {
      bank: SAMPLE_BANKS[1],
      periods: [
        {
          financial_year_label: '2024',
          period_start: '2024-01-01',
          period_end: '2024-12-31',
          currency_code: 'KES',
          unit_scale: 'thousands',
          reporting_basis: 'consolidated',
          metrics: {
            total_assets: {
              value: 743190140,
              raw_value: '743190140.0000',
              unit_type: 'currency',
              currency_code: 'KES',
              unit_scale: 'thousands',
              value_type: 'reported',
              verification_status: 'verified',
              evidence: [
                {
                  annual_report_id: 9,
                  page_number: 108,
                  table_name: 'Consolidated Statement of Financial Position',
                  original_label: 'TOTAL ASSETS',
                  raw_value_text: '743,190,140',
                },
              ],
            },
          },
          derived_calculations: {},
        },
      ],
    },
  ],
};

describe('BankLens Frontend Components', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders overview dashboard with currency guard, KPI units, and interactive filters', () => {
    render(<OverviewClient initialData={SAMPLE_OVERVIEW} />);

    expect(screen.getByText('Financial Performance Overview')).toBeInTheDocument();
    expect(screen.getByText(/Currency & Basis Guard Active/i)).toBeInTheDocument();
    expect(screen.getByText('ETB 59.20B')).toBeInTheDocument();
    expect(screen.getByText('KES 743.19B')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Verify Balance Sheet (p. 22)' })
    ).toHaveAttribute(
      'href',
      '/reports/3?page=22'
    );

    // Filter to Zemen Bank + incompatible year 2024 -> shows clean empty state
    fireEvent.change(screen.getByLabelText('Institution'), {
      target: { value: 'zemen-bank' },
    });
    fireEvent.change(screen.getByLabelText('Financial Year'), {
      target: { value: '2024' },
    });
    expect(
      screen.getByText(/No verified periods match the current filter/i)
    ).toBeInTheDocument();
  });

  it('shows comparability warning when incompatible currencies are compared', async () => {
    const initialComp: ComparisonPayload = {
      comparability: {
        comparable: false,
        currencies: ['ETB', 'KES'],
        bases: ['bank_only', 'consolidated'],
        reason: 'Different reporting currencies (ETB, KES).',
      },
      rows: [
        {
          bank_slug: 'zemen-bank',
          bank_name: 'Zemen Bank',
          annual_report_id: 3,
          report_title: 'Zemen Bank S.C. Annual Report 2023/24',
          financial_year_label: '2023/24',
          period_end: '2024-06-30',
          metric_code: 'total_assets',
          metric_name: 'Total Assets',
          unit_type: 'currency',
          value: 59200783,
          currency_code: 'ETB',
          unit_scale: 'thousands',
          reporting_basis: 'bank_only',
          value_type: 'reported',
          verification_status: 'verified',
          evidence_pages: [22],
        },
      ],
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => initialComp,
      })
    );

    render(
      <CompareClient
        banks={SAMPLE_BANKS}
        metrics={SAMPLE_DEFINITIONS}
        initialComparison={initialComp}
      />
    );

    expect(
      screen.getByText(/Incompatible Currency \/ Basis Warning:/i)
    ).toBeInTheDocument();
    expect(screen.getByText("ETB'000 59,200,783")).toBeInTheDocument();
    expect(screen.getByText('Report #3 · p. 22')).toHaveAttribute(
      'href',
      '/reports/3?page=22'
    );
  });

  it('supports PDF viewer zoom, fit modes, download action, and document search', async () => {
    const sampleReport: AnnualReportItem = {
      id: 3,
      bank_id: 1,
      bank: SAMPLE_BANKS[0],
      report_key: 'zemen-2023-24',
      title: 'Zemen Bank S.C. Annual Report 2023/24',
      financial_year_label: '2023/24',
      period_start: '2023-07-01',
      period_end: '2024-06-30',
      currency_code: 'ETB',
      unit_scale: 'thousands',
      reporting_basis: 'bank_only',
      audit_status: 'audited',
      auditor_name: 'HST-Audit LLP',
      source_url: 'https://zemenbank.com/2024.pdf',
      sha256: 'c222e40f0545e7bc',
      file_size_bytes: 13160825,
      downloaded_at: null,
      page_count: 69,
      extraction_status: 'extracted',
      verification_status: 'verified',
    };

    const samplePage: ReportPagePayload = {
      report: sampleReport,
      page_number: 22,
      text_content: 'Total assets 59,200,783 ETB thousands',
      tables: [],
      extraction_method: 'ocr_font_repair',
      char_count: 38,
      warnings: [],
    };

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          matches: [{ page_number: 22, snippet: 'Total assets 59,200,783' }],
        }),
      })
    );

    render(<ReportViewerClient report={sampleReport} initialPage={samplePage} />);

    expect(
      screen.getByRole('link', { name: 'Download Original PDF' })
    ).toHaveAttribute(
      'href',
      'http://localhost:8081/api/v1/reports/3/pdf?download=1'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByText('125%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Fit Page' }));
    expect(screen.getByText('Page')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Search report...'), {
      target: { value: 'Total assets' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Search report' }));

    await waitFor(() => {
      expect(screen.getByText(/1 matching page\(s\)/i)).toBeInTheDocument();
    });
  });

  it('submits a chat question and renders clickable report page citations', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          conversation_id: 42,
          message: {
            id: 100,
            role: 'assistant',
            content: 'Zemen Bank total assets reached ETB 59,200,783 thousand [SRC-1].',
            intent: 'numerical',
            citations: [
              {
                source_id: 'SRC-1',
                annual_report_id: 3,
                report_title: 'Zemen Bank S.C. Annual Report 2023/24',
                bank_name: 'Zemen Bank S.C.',
                financial_year_label: '2023/24',
                page_number: 22,
                excerpt: 'Total assets: 59,200,783',
              },
            ],
            calculations: [],
            metadata: {},
            created_at: '2026-11-29T12:00:00Z',
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [
            {
              id: 42,
              title: 'What were Zemen Bank total assets in 2023/24?',
              bank_filter: null,
              year_filter: null,
            },
          ],
        }),
      });

    vi.stubGlobal('fetch', fetchMock);

    render(<AssistantClient banks={SAMPLE_BANKS} initialConversations={[]} />);

    const input = screen.getByPlaceholderText(/Ask a numerical, narrative, or mixed question/i);
    fireEvent.change(input, {
      target: { value: 'What were Zemen Bank total assets in 2023/24?' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Ask/i }));

    await waitFor(() => {
      expect(
        screen.getByText(/Zemen Bank total assets reached ETB 59,200,783 thousand/i)
      ).toBeInTheDocument();
    });

    const citationLink = screen.getByRole('link', {
      name: /Zemen Bank S\.C\. \(2023\/24\) p\. 22/i,
    });
    expect(citationLink).toHaveAttribute('href', '/reports/3?page=22');
  });

  it('displays an error state if the chat API fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ message: 'Server unavailable' }),
      })
    );

    render(<AssistantClient banks={SAMPLE_BANKS} initialConversations={[]} />);

    const input = screen.getByPlaceholderText(/Ask a numerical, narrative, or mixed question/i);
    fireEvent.change(input, { target: { value: 'Test error handling' } });
    fireEvent.click(screen.getByRole('button', { name: /Ask/i }));

    await waitFor(() => {
      expect(screen.getByText('Server unavailable')).toBeInTheDocument();
    });
  });
});
