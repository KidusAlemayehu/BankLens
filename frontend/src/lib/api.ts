import type {
  AnnualReportItem,
  AuthUser,
  BankSummary,
  IngestionJobItem,
  ReportMetricItem,
} from './types';

export const AUTH_TOKEN_STORAGE_KEY = 'banklens_api_token';

export class ApiError extends Error {
  status: number;
  payload: Record<string, unknown> | null;

  constructor(
    message: string,
    status: number,
    payload: Record<string, unknown> | null = null
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export function getStoredAuthToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors in restricted environments
  }
}

const CHAT_TOKEN_STORAGE_KEY = 'banklens_chat_token';

/** Private key to this browser's chat history. The server stores only its hash. */
export function getStoredChatToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage.getItem(CHAT_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredChatToken(token: string | null): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    if (token) {
      window.localStorage.setItem(CHAT_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(CHAT_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors in restricted environments
  }
}

export function getServerApiBase(): string {
  return (
    process.env.INTERNAL_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    'http://localhost:8081/api/v1'
  ).replace(/\/$/, '');
}

export function getPublicApiBase(): string {
  return (
    process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8081/api/v1'
  ).replace(/\/$/, '');
}

export async function apiFetch<T>(
  path: string,
  options?: RequestInit & { server?: boolean; token?: string | null }
): Promise<T> {
  const base = options?.server ? getServerApiBase() : getPublicApiBase();
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;
  const bearer =
    options?.token !== undefined
      ? options.token
      : !options?.server
        ? getStoredAuthToken()
        : null;

  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      ...(options?.headers ?? {}),
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    let message = `API request failed (${response.status})`;
    let payload: Record<string, unknown> | null = null;
    try {
      const errBody = await response.json();
      payload = errBody;
      if (errBody?.message) {
        message = String(errBody.message);
      }
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(message, response.status, payload);
  }

  return response.json() as Promise<T>;
}

export async function loginApi(
  email: string,
  password: string
): Promise<{ token: string; user: AuthUser }> {
  return apiFetch<{ token: string; user: AuthUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
    token: null,
  });
}

export async function fetchMeApi(token: string): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>('/auth/me', { token });
}

export async function logoutApi(token: string): Promise<void> {
  await apiFetch('/auth/logout', { method: 'POST', token });
}

export async function registerBankApi(
  payload: {
    name: string;
    short_name?: string;
    country: string;
    currency_code: string;
    fiscal_year_end_month?: number;
    fiscal_year_end_day?: number;
    website_url?: string;
    notes?: string;
  },
  token?: string | null
): Promise<{ data: BankSummary }> {
  return apiFetch<{ data: BankSummary }>('/banks', {
    method: 'POST',
    body: JSON.stringify(payload),
    token,
  });
}

export function uploadReportWithProgress(
  formData: FormData,
  token: string,
  onProgress: (percent: number) => void
): Promise<{ report: AnnualReportItem; job: IngestionJobItem }> {
  const url = `${getPublicApiBase()}/reports/upload`;

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
      }
    };

    xhr.onload = () => {
      let body: Record<string, unknown> | null = null;
      try {
        body = JSON.parse(xhr.responseText || '{}');
      } catch {
        body = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && body) {
        onProgress(100);
        resolve(body as { report: AnnualReportItem; job: IngestionJobItem });
        return;
      }

      const validationErrors = body?.errors as
        | Record<string, string[]>
        | undefined;
      const firstValidationMsg = validationErrors
        ? Object.values(validationErrors).flat()[0]
        : null;
      const message =
        firstValidationMsg ||
        (body?.message ? String(body.message) : `Upload failed (${xhr.status})`);

      reject(new ApiError(message, xhr.status, body));
    };

    xhr.onerror = () => {
      reject(new ApiError('Network error while uploading report.', 0, null));
    };

    xhr.send(formData);
  });
}

export async function updateReportMetadataApi(
  reportKey: string,
  payload: Record<string, unknown>,
  token?: string | null
): Promise<{ data: AnnualReportItem }> {
  return apiFetch<{ data: AnnualReportItem }>(
    `/reports/${encodeURIComponent(reportKey)}/metadata`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
      token,
    }
  );
}

export async function verifyMetricApi(
  metricId: number,
  payload: {
    verification_status:
      | 'verified'
      | 'rejected'
      | 'needs_clarification'
      | 'pending_review';
    value_numeric?: number;
    unit_scale?: string;
    reporting_basis?: string;
    notes?: string | null;
  },
  token?: string | null
): Promise<{
  metric: ReportMetricItem;
  report_verification_status: string;
}> {
  return apiFetch(`/financial-metrics/${metricId}/verify`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
    token,
  });
}

export async function verifyReportApi(
  reportKey: string,
  payload: { verification_status: 'verified' | 'rejected' | 'needs_clarification' | 'pending_review' },
  token?: string | null
): Promise<{ data: AnnualReportItem }> {
  return apiFetch(`/reports/${encodeURIComponent(reportKey)}/verify`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
    token,
  });
}

export async function setReportPublishedApi(
  reportKey: string,
  published: boolean,
  token?: string | null
): Promise<{ data: AnnualReportItem }> {
  return apiFetch(`/reports/${encodeURIComponent(reportKey)}/publish`, {
    method: published ? 'POST' : 'DELETE',
    token,
  });
}

export async function proposeMetricsWithAgentApi(
  reportKey: string,
  token?: string | null
): Promise<{ proposals_count: number; tokens_used: number; elapsed_ms: number }> {
  return apiFetch(`/reports/${encodeURIComponent(reportKey)}/agent-propose`, {
    method: 'POST',
    token,
  });
}

export async function fetchReportPdfBlobUrl(
  reportKey: string,
  token: string,
  download = false
): Promise<string> {
  const url = `${getPublicApiBase()}/reports/${encodeURIComponent(reportKey)}/pdf${download ? '?download=1' : ''}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new ApiError(`Failed to load PDF (${res.status})`, res.status);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

const THOUSANDS_PER_SCALE: Record<string, number> = {
  units: 0.001,
  thousands: 1,
  millions: 1_000,
  billions: 1_000_000,
};

/** Chart value in billions, using the figure's own scale. Null when missing or unknown, so charts show a gap. */
export function toBillions(
  point: { value: number; unit_scale: string } | null | undefined
): number | null {
  const factor = point ? THOUSANDS_PER_SCALE[point.unit_scale] : undefined;
  if (!point || factor === undefined || Number.isNaN(point.value)) return null;
  return Number(((point.value * factor) / 1_000_000).toFixed(2));
}

export function formatFinancialValue(
  value: number | null | undefined,
  currencyCode: string,
  unitScale: string,
  unitType: 'currency' | 'percentage' = 'currency'
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  if (unitType === 'percentage' || unitScale === 'percentage') {
    return `${value.toFixed(2)}%`;
  }

  const factor = THOUSANDS_PER_SCALE[unitScale];
  if (factor !== undefined && unitScale !== 'units') {
    value *= factor;
    const abs = Math.abs(value);
    if (abs >= 1_000_000) {
      return `${currencyCode} ${(value / 1_000_000).toFixed(2)}B`;
    }
    if (abs >= 1_000) {
      return `${currencyCode} ${(value / 1_000).toFixed(1)}M`;
    }
    return `${currencyCode} ${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}K`;
  }

  return `${currencyCode} ${value.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

export function formatExactThousands(
  value: number | null | undefined,
  currencyCode: string,
  unitScale: string,
  unitType: 'currency' | 'percentage' = 'currency'
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—';
  }
  if (unitType === 'percentage' || unitScale === 'percentage') {
    return `${value.toFixed(2)}%`;
  }
  const suffix = unitScale === 'thousands' ? "'000" : ` (${unitScale})`;
  return `${currencyCode}${suffix} ${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}
