import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OverviewClient } from '@/components/OverviewClient';
import { CompareClient } from '@/components/CompareClient';
import { AssistantClient } from '@/components/AssistantClient';
import { ReportViewerClient } from '@/components/ReportViewerClient';
import { ReportsLibraryClient } from '@/components/ReportsLibraryClient';
import { ReportWorkflowPanel } from '@/components/ReportWorkflowPanel';
import { formatFinancialValue, toBillions } from '@/lib/api';
import { SignInModal } from '@/components/SignInModal';
import * as AuthContextModule from '@/components/AuthContext';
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
    window.localStorage.clear();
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

  it('displays newly registered pending institutions on the overview dashboard alongside verified banks', () => {
    const withPending: DashboardOverviewPayload = {
      ...SAMPLE_OVERVIEW,
      banks_count: 3,
      registered_banks: [
        {
          id: 1,
          slug: 'zemen-bank',
          name: 'Zemen Bank S.C.',
          short_name: 'Zemen Bank',
          country: 'Ethiopia',
          currency_code: 'ETB',
          annual_reports_count: 1,
          verified_reports_count: 1,
          pending_reports_count: 0,
          has_verified_metrics: true,
        },
        {
          id: 9,
          slug: 'dashen-bank-sc',
          name: 'Dashen Bank S.C.',
          short_name: 'Dashen Bank',
          country: 'Ethiopia',
          currency_code: 'ETB',
          annual_reports_count: 1,
          verified_reports_count: 0,
          pending_reports_count: 1,
          has_verified_metrics: false,
        },
      ],
    };

    render(<OverviewClient initialData={withPending} />);

    expect(
      screen.getByText(/Registered Institutions Awaiting Verified Metrics \(1\)/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Dashen Bank S.C.')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Review Reports/i })
    ).toHaveAttribute('href', '/reports?bank=dashen-bank-sc');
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

    render(<AssistantClient banks={SAMPLE_BANKS} />);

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

  it('renders formatted markdown headings, lists, tables, and inline citation links without raw hashtags or asterisks', async () => {
    const markdownReply = [
      '### **1. Financial Highlights (2023/24)**',
      '* **Total Assets:** **ETB 59,200,783 thousand** [SRC-1, SRC-2].',
      '  * Cost-to-Income Ratio stood at *40.6%*.',
      '---',
      '| Metric | Value |',
      '| :--- | ---: |',
      '| Net Profit | ETB 2,392,430K |',
    ].join('\n');

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          conversation_id: 44,
          message: {
            id: 90,
            role: 'assistant',
            content: markdownReply,
            intent: 'mixed',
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
              {
                source_id: 'SRC-2',
                annual_report_id: 3,
                report_title: 'Zemen Bank S.C. Annual Report 2023/24',
                bank_name: 'Zemen Bank S.C.',
                financial_year_label: '2023/24',
                page_number: 17,
                excerpt: 'Board governance highlights',
              },
            ],
            calculations: [],
            metadata: { gemini_used: true },
            created_at: '2026-11-29T12:00:00Z',
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: [] }),
      });

    vi.stubGlobal('fetch', fetchMock);

    render(<AssistantClient banks={SAMPLE_BANKS} />);

    const input = screen.getByPlaceholderText(/Ask a numerical, narrative, or mixed question/i);
    fireEvent.change(input, { target: { value: 'Summarize Zemen Bank highlights' } });
    fireEvent.click(screen.getByRole('button', { name: /Ask/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 3, name: '1. Financial Highlights (2023/24)' })
      ).toBeInTheDocument();
    });

    // No raw markdown syntax hashes or bold asterisks rendered verbatim
    expect(screen.queryByText(/###/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\*\*Total Assets:\*\*/)).not.toBeInTheDocument();

    // Bold financial label & value, table cell, and inline clickable citation pills rendered
    expect(screen.getByText('ETB 59,200,783 thousand')).toBeInTheDocument();
    expect(screen.getByText('ETB 2,392,430K')).toBeInTheDocument();
    const citLinks = screen.getAllByRole('link', { name: /SRC-1/i });
    expect(citLinks.length).toBeGreaterThanOrEqual(2);
    citLinks.forEach((lnk) => expect(lnk).toHaveAttribute('href', '/reports/3?page=22'));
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

    render(<AssistantClient banks={SAMPLE_BANKS} />);

    const input = screen.getByPlaceholderText(/Ask a numerical, narrative, or mixed question/i);
    fireEvent.change(input, { target: { value: 'Test error handling' } });
    fireEvent.click(screen.getByRole('button', { name: /Ask/i }));

    await waitFor(() => {
      expect(screen.getByText('Server unavailable')).toBeInTheDocument();
    });
  });

  it('supports upload file validation, removal, bank registration, and source filters in ReportsLibraryClient', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: {
        id: 1,
        name: 'Lead Reviewer',
        email: 'reviewer@banklens.local',
        role: 'admin',
        capabilities: {
          can_upload_reports: true,
          can_register_banks: true,
          can_verify_metrics: true,
        },
      },
      token: 'test-bearer-token',
      loading: false,
      loginModalOpen: false,
      setLoginModalOpen: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
    });

    const sampleReports: AnnualReportItem[] = [
      {
        id: 1,
        bank_id: 1,
        bank: SAMPLE_BANKS[0],
        report_key: 'zemen-2023-24',
        source_type: 'seeded',
        title: 'Zemen Bank S.C. Annual Report 2023/24',
        financial_year_label: '2023/24',
        period_start: '2023-07-01',
        period_end: '2024-06-30',
        currency_code: 'ETB',
        unit_scale: 'thousands',
        reporting_basis: 'bank_only',
        audit_status: 'audited',
        auditor_name: 'Audit Service Corp',
        source_url: 'https://zemenbank.com/test.pdf',
        sha256: 'abc123456789',
        file_size_bytes: 1024000,
        downloaded_at: null,
        page_count: 69,
        extraction_status: 'extracted',
        verification_status: 'verified',
      },
    ];

    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes('/banks') && init?.method === 'POST') {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            data: {
              id: 10,
              slug: 'dashen-bank-sc',
              name: 'Dashen Bank S.C.',
              short_name: 'Dashen Bank',
              country: 'Ethiopia',
              currency_code: 'ETB',
            },
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ data: sampleReports }),
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(
      <ReportsLibraryClient
        initialReports={sampleReports}
        initialBanks={SAMPLE_BANKS}
      />
    );

    // Toggle upload panel
    fireEvent.click(
      screen.getByRole('button', { name: /Upload Annual Report/i })
    );

    const fileInput = screen.getByTestId('pdf-file-input');

    // Reject non-PDF client-side
    const txtFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [txtFile] } });
    expect(screen.getByText(/is not a PDF document/i)).toBeInTheDocument();

    // Accept PDF, display filename, and allow removal before upload
    const pdfFile = new File(['%PDF-1.4'], 'dashen_2025.pdf', {
      type: 'application/pdf',
    });
    fireEvent.change(fileInput, { target: { files: [pdfFile] } });
    expect(screen.getByText('dashen_2025.pdf')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Remove dashen_2025\.pdf/i }));
    expect(screen.queryByText('dashen_2025.pdf')).not.toBeInTheDocument();

    // Inline bank registration creates and selects new bank
    fireEvent.click(screen.getByRole('button', { name: /Register new bank/i }));
    fireEvent.change(
      screen.getByPlaceholderText(/Full legal name/i),
      { target: { value: 'Dashen Bank S.C.' } }
    );
    fireEvent.click(screen.getByRole('button', { name: /Create Bank Record/i }));

    await waitFor(() => {
      expect(screen.getByText(/Dashen Bank S\.C\. \(Ethiopia · ETB\)/i)).toBeInTheDocument();
    });

    // Source filter triggers filtered /reports API request
    fireEvent.change(screen.getByLabelText(/Filter by provenance source/i), {
      target: { value: 'seeded' },
    });

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/reports?source_type=seeded'),
        expect.any(Object)
      );
    });
  });

  it('allows reviewers to verify candidate metrics and jump to source pages in ReportWorkflowPanel', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: {
        id: 1,
        name: 'Lead Reviewer',
        email: 'reviewer@banklens.local',
        role: 'reviewer',
        capabilities: {
          can_upload_reports: true,
          can_register_banks: true,
          can_verify_metrics: true,
        },
      },
      token: 'reviewer-token',
      loading: false,
      loginModalOpen: false,
      setLoginModalOpen: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
    });

    const onReportUpdated = vi.fn();
    const onJumpToPage = vi.fn();

    const fetchMock = vi.fn().mockImplementation((url: string, init?: RequestInit) => {
      if (url.includes('/metrics') && (!init || !init.method)) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            metrics: [
              {
                id: 501,
                metric_code: 'total_assets',
                metric_name: 'Total Assets',
                unit_type: 'currency',
                value_numeric: 85400000,
                currency_code: 'ETB',
                unit_scale: 'thousands',
                reporting_basis: 'bank_only',
                financial_year_label: '2025/26',
                period_start: null,
                period_end: null,
                value_type: 'reported',
                verification_status: 'pending_review',
                verified_at: null,
                notes: null,
                evidence: [
                  {
                    page_number: 14,
                    table_name: 'Statement of Financial Position',
                    original_label: 'Total Assets',
                    raw_value_text: '85,400,000',
                  },
                ],
              },
            ],
          }),
        });
      }
      if (url.includes('/jobs')) {
        return Promise.resolve({ ok: true, json: async () => ({ jobs: [] }) });
      }
      if (url.includes('/financial-metrics/501/verify')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            metric: { id: 501, verification_status: 'verified' },
            report_verification_status: 'verified',
          }),
        });
      }
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    vi.stubGlobal('fetch', fetchMock);

    const pendingReport: AnnualReportItem = {
      id: 99,
      bank_id: 1,
      bank: SAMPLE_BANKS[0],
      report_key: 'upload-cand-1',
      source_type: 'user_uploaded',
      title: 'Zemen Pending Report',
      financial_year_label: '2025/26',
      period_start: null,
      period_end: null,
      currency_code: 'ETB',
      unit_scale: 'thousands',
      reporting_basis: 'bank_only',
      audit_status: 'pending_review',
      auditor_name: null,
      source_url: null,
      sha256: 'deadbeef1234',
      file_size_bytes: 512000,
      downloaded_at: null,
      page_count: 25,
      extraction_status: 'indexed',
      verification_status: 'pending_review',
    };

    render(
      <ReportWorkflowPanel
        report={pendingReport}
        onReportUpdated={onReportUpdated}
        onJumpToPage={onJumpToPage}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('Total Assets')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Jump to p\. 14/i }));
    expect(onJumpToPage).toHaveBeenCalledWith(14);

    fireEvent.change(screen.getByLabelText('Unit scale for Total Assets'), {
      target: { value: 'millions' },
    });
    fireEvent.click(screen.getByRole('button', { name: /^Verify$/i }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/financial-metrics/501/verify'),
        expect.objectContaining({
          method: 'PATCH',
          body: expect.stringContaining('"unit_scale":"millions"'),
        })
      );
      expect(onReportUpdated).toHaveBeenCalledWith(
        expect.objectContaining({ verification_status: 'verified' })
      );
    });
  });

  it('keeps the chat token and sends it with history and follow-up requests', async () => {
    const chatToken = 'a'.repeat(40);
    const fetchMock = vi.fn().mockImplementation((url: string) =>
      Promise.resolve({
        ok: true,
        json: async () =>
          url.endsWith('/chat')
            ? {
                conversation_id: 7,
                chat_token: chatToken,
                message: {
                  id: 1,
                  role: 'assistant',
                  content: 'An answer.',
                  citations: [],
                  calculations: [],
                  metadata: {},
                  created_at: null,
                },
              }
            : { data: [{ id: 7, title: 'My saved question', bank_filter: null, year_filter: null }] },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const { unmount } = render(<AssistantClient banks={SAMPLE_BANKS} />);
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Explain Zemen Bank profitability/i }));
    expect(await screen.findByText('My saved question')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][1].headers).not.toHaveProperty('X-Chat-Token');
    expect(fetchMock.mock.calls[1][1].headers).toHaveProperty('X-Chat-Token', chatToken);

    unmount();
    render(<AssistantClient banks={SAMPLE_BANKS} />);
    expect(await screen.findByText('My saved question')).toBeInTheDocument();
  });

  it('offers no built-in accounts or passwords on the sign-in dialog', () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: null,
      token: null,
      loading: false,
      loginModalOpen: true,
      setLoginModalOpen: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
    });
    render(<SignInModal />);
    expect(screen.getByLabelText('Email address')).toHaveValue('');
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('lets a reviewer publish a verified report, but not an unverified one', async () => {
    vi.spyOn(AuthContextModule, 'useAuth').mockReturnValue({
      user: {
        id: 1,
        name: 'Lead Reviewer',
        email: 'reviewer@example.test',
        role: 'reviewer',
        capabilities: { can_upload_reports: true, can_register_banks: true, can_verify_metrics: true },
      },
      token: 'reviewer-token',
      loading: false,
      loginModalOpen: false,
      setLoginModalOpen: vi.fn(),
      login: vi.fn(),
      logout: vi.fn(),
    });
    const report = {
      id: 99,
      bank_id: 1,
      report_key: 'upload-1',
      source_type: 'user_uploaded',
      title: 'Upload',
      verification_status: 'pending_review',
      published_at: null,
    } as AnnualReportItem;
    const published = { ...report, verification_status: 'verified', published_at: '2026-12-24T00:00:00Z' };
    const fetchMock = vi.fn().mockImplementation((url: string) =>
      Promise.resolve({
        ok: true,
        json: async () => (url.endsWith('/publish') ? { data: published } : { metrics: [], jobs: [] }),
      })
    );
    vi.stubGlobal('fetch', fetchMock);
    const onReportUpdated = vi.fn();
    const props = { onReportUpdated, onJumpToPage: vi.fn() };

    const { rerender } = render(<ReportWorkflowPanel report={report} {...props} />);
    expect(screen.getByRole('button', { name: 'Publish Report' })).toBeDisabled();

    rerender(<ReportWorkflowPanel report={{ ...report, verification_status: 'verified' }} {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Publish Report' }));
    await waitFor(() => expect(onReportUpdated).toHaveBeenCalledWith(published));
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/reports/upload-1/publish'),
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('uses each figure\'s own unit scale and never guesses an unknown one', () => {
    expect(toBillions({ value: 607_197_719, unit_scale: 'thousands' })).toBe(607.2);
    expect(toBillions({ value: 607_198, unit_scale: 'millions' })).toBe(607.2);
    expect(toBillions({ value: 607_197_719, unit_scale: 'unknown' })).toBeNull();
    expect(formatFinancialValue(607_198, 'KES', 'millions')).toBe('KES 607.20B');
    expect(formatFinancialValue(607_197_719, 'KES', 'thousands')).toBe('KES 607.20B');
  });

  it('warns when an answer cites no source', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          conversation_id: 1,
          data: [],
          message: { id: 1, role: 'assistant', content: 'Unsupported.', citations: [], calculations: [], metadata: { gemini_used: true, uncited: true }, created_at: null },
        }),
      })
    );
    render(<AssistantClient banks={SAMPLE_BANKS} />);
    fireEvent.click(screen.getByRole('button', { name: /Explain Zemen Bank profitability/i }));
    expect(await screen.findByText(/No sources cited/i)).toBeInTheDocument();
  });
});
