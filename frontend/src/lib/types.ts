export interface MetricEvidenceItem {
  annual_report_id: number;
  page_number: number;
  table_name: string | null;
  original_label: string;
  raw_value_text: string;
}

export interface FinancialMetricPoint {
  value: number;
  raw_value: string;
  unit_type: 'currency' | 'percentage';
  currency_code: string;
  unit_scale: string;
  value_type: 'reported' | 'derived';
  verification_status: string;
  evidence: MetricEvidenceItem[];
}

export interface DerivedCalcResult {
  value: number | null;
  formula: string;
  status: string;
  inputs?: Record<string, unknown>;
}

export interface BankPeriodData {
  financial_year_label: string;
  period_start: string | null;
  period_end: string | null;
  currency_code: string;
  unit_scale: string;
  reporting_basis: string;
  metrics: Record<string, FinancialMetricPoint>;
  derived_calculations: Record<string, DerivedCalcResult>;
}

export interface BankSummary {
  id: number;
  slug: string;
  name: string;
  short_name: string;
  country: string;
  currency_code: string;
  fiscal_year_end_month?: number;
  fiscal_year_end_day?: number;
  website_url?: string | null;
  notes?: string | null;
  annual_reports_count?: number;
  annual_reports?: AnnualReportItem[];
}

export interface BankSeries {
  bank: BankSummary;
  periods: BankPeriodData[];
}

export interface ComparabilityInfo {
  comparable: boolean;
  currencies: string[];
  bases: string[];
  reason: string | null;
}

export interface MetricDefinitionItem {
  id: number;
  code: string;
  name: string;
  category: string;
  unit_type: 'currency' | 'percentage';
  formula_description: string | null;
  definition_notes: string | null;
  is_derived: boolean;
  higher_is_better: boolean | null;
  display_order: number;
}

export interface RegisteredBankOverviewItem {
  id: number;
  slug: string;
  name: string;
  short_name: string;
  country: string;
  currency_code: string;
  annual_reports_count: number;
  verified_reports_count: number;
  pending_reports_count: number;
  has_verified_metrics: boolean;
}

export interface DashboardOverviewPayload {
  banks_count: number;
  comparability: ComparabilityInfo;
  metric_definitions: MetricDefinitionItem[];
  registered_banks?: RegisteredBankOverviewItem[];
  series_by_bank: BankSeries[];
}

export interface AuthCapabilities {
  can_upload_reports: boolean;
  can_register_banks: boolean;
  can_verify_metrics: boolean;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'viewer' | 'uploader' | 'reviewer' | 'admin' | string;
  capabilities: AuthCapabilities;
}

export interface AnnualReportItem {
  id: number;
  bank_id: number;
  bank?: BankSummary;
  report_key: string;
  source_type?: 'seeded' | 'user_uploaded' | 'admin_uploaded' | 'external_import' | string;
  uploaded_by?: number | null;
  uploader?: { id: number; name: string; role: string } | null;
  title: string;
  financial_year_label: string;
  period_start: string | null;
  period_end: string | null;
  publication_date?: string | null;
  currency_code: string;
  unit_scale: string;
  reporting_basis: string;
  audit_status: string;
  auditor_name: string | null;
  description?: string | null;
  source_url: string | null;
  original_filename?: string | null;
  mime_type?: string | null;
  sha256: string;
  file_size_bytes: number;
  downloaded_at: string | null;
  uploaded_at?: string | null;
  indexed_at?: string | null;
  published_at?: string | null;
  is_public?: boolean;
  page_count: number;
  extraction_status: string;
  verification_status: string;
  pages_count?: number;
  chunks_count?: number;
  metrics_count?: number;
}

export interface IngestionJobItem {
  id: number;
  annual_report_id: number;
  job_type: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | string;
  attempts: number;
  progress_percent: number;
  started_at: string | null;
  completed_at: string | null;
  error_message: string | null;
  metadata_json?: Record<string, unknown> | null;
  created_at?: string;
}

export interface ReportMetricItem {
  id: number;
  metric_code: string;
  metric_name: string;
  unit_type: 'currency' | 'percentage';
  value_numeric: number;
  currency_code: string;
  unit_scale: string;
  reporting_basis: string;
  financial_year_label: string | null;
  period_start: string | null;
  period_end: string | null;
  value_type: string;
  verification_status: 'pending_review' | 'verified' | 'rejected' | 'needs_clarification' | string;
  verified_at: string | null;
  notes: string | null;
  evidence: Array<{
    page_number: number;
    table_name: string | null;
    original_label: string;
    raw_value_text: string;
    extraction_method?: string;
  }>;
}

export interface ReportPagePayload {
  report: AnnualReportItem;
  page_number: number;
  text_content: string | null;
  tables: Array<{
    table_index: number;
    headers: string[];
    rows: string[][];
    row_count: number;
  }>;
  extraction_method: string;
  char_count: number;
  warnings: string[];
}

export interface ComparisonRow {
  bank_slug: string;
  bank_name: string;
  annual_report_id: number;
  report_title: string;
  financial_year_label: string;
  period_end: string;
  metric_code: string;
  metric_name: string;
  unit_type: 'currency' | 'percentage';
  value: number;
  currency_code: string;
  unit_scale: string;
  reporting_basis: string;
  value_type: string;
  verification_status: string;
  evidence_pages: number[];
}

export interface ComparisonPayload {
  comparability: ComparabilityInfo;
  rows: ComparisonRow[];
}

export interface CitationItem {
  source_id: string;
  kind?: string;
  annual_report_id: number;
  report_key?: string;
  report_title: string;
  bank_slug?: string;
  bank_name: string;
  financial_year_label: string;
  page_number: number;
  section_title?: string | null;
  chunk_type?: string;
  excerpt: string;
}

export interface ChatMessageItem {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  intent?: string | null;
  citations: CitationItem[];
  calculations: unknown[];
  metadata: Record<string, unknown>;
  created_at: string | null;
}

export interface ChatConversationSummary {
  id: number;
  title: string;
  bank_filter: string | null;
  year_filter: string | null;
  messages_count?: number;
  updated_at?: string;
}
