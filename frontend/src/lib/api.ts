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
  options?: RequestInit & { server?: boolean }
): Promise<T> {
  const base = options?.server ? getServerApiBase() : getPublicApiBase();
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options?.headers ?? {}),
    },
    cache: 'no-store',
  });

  if (!response.ok) {
    let message = `API request failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody?.message) {
        message = String(errBody.message);
      }
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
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

  // Values are stored in thousands in our verified reports; format cleanly in Billions/Millions for cards when large.
  if (unitScale === 'thousands') {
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
