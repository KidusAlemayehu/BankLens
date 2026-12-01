export const CHART_PALETTE = {
  primary: '#0D9488',
  secondary: '#3B82F6',
  third: '#8B5CF6',
  fourth: '#D97706',
  neutral: '#64748B',
  grid: '#DFE7E3',
  axisText: '#64748B',
} as const;

export const CHART_SERIES_COLORS = [
  CHART_PALETTE.primary,
  CHART_PALETTE.secondary,
  CHART_PALETTE.third,
  CHART_PALETTE.fourth,
  CHART_PALETTE.neutral,
] as const;

export const CHART_TOOLTIP_STYLE: React.CSSProperties = {
  backgroundColor: '#FFFFFF',
  border: '1px solid #DFE7E3',
  borderRadius: '8px',
  fontSize: '12px',
  color: '#172B2A',
  boxShadow: '0 1px 2px rgba(23, 43, 42, 0.06)',
};
