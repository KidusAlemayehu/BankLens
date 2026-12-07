<?php

namespace App\Services\Financial;

use App\Models\Bank;
use App\Models\FinancialMetric;
use App\Models\MetricDefinition;
use Illuminate\Support\Collection;

class FinancialDataService
{
    public function __construct(
        private readonly FinancialCalculatorService $calculator,
    ) {}

    /**
     * Fetch verified financial metrics of public reports, with evidence and filters.
     *
     * @param  array{bank_slugs?: array<int, string>, years?: array<int, string>, metric_codes?: array<int, string>, include_unverified?: bool}  $filters
     * @return Collection<int, FinancialMetric>
     */
    public function queryMetrics(array $filters = []): Collection
    {
        $query = FinancialMetric::query()
            ->with(['bank', 'annualReport', 'metricDefinition', 'evidence'])
            ->orderBy('period_end')
            ->orderBy('bank_id');

        if (empty($filters['include_unverified'])) {
            $query->where('verification_status', 'verified')
                ->whereHas('annualReport', fn ($r) => $r->public());
        }

        if (! empty($filters['bank_slugs'])) {
            $slugs = $filters['bank_slugs'];
            $query->whereHas('bank', fn ($q) => $q->whereIn('slug', $slugs));
        }

        if (! empty($filters['years'])) {
            $query->whereIn('financial_year_label', $filters['years']);
        }

        if (! empty($filters['metric_codes'])) {
            $codes = $filters['metric_codes'];
            $query->whereHas('metricDefinition', fn ($q) => $q->whereIn('code', $codes));
        }

        return $query->get();
    }

    /**
     * Build bank overview KPIs, trends, and deterministic ratios.
     *
     * @return array<string, mixed>
     */
    public function buildOverview(?string $bankSlug = null, ?string $yearLabel = null): array
    {
        $metrics = $this->queryMetrics([
            'bank_slugs' => $bankSlug ? [$bankSlug] : [],
            'years' => $yearLabel ? [$yearLabel] : [],
        ]);

        $banks = Bank::withCount([
            'annualReports',
            'annualReports as verified_reports_count' => fn ($q) => $q->public(),
            'annualReports as pending_reports_count' => fn ($q) => $q->whereIn('verification_status', ['pending_review', 'needs_clarification']),
        ])->orderBy('name')->get();
        $definitions = MetricDefinition::orderBy('display_order')->get();

        $seriesByBank = [];
        $verifiedBankIds = [];
        foreach ($banks as $bank) {
            $bankMetrics = $metrics->where('bank_id', $bank->id);
            if ($bankMetrics->isEmpty()) {
                continue;
            }
            $verifiedBankIds[$bank->id] = true;

            $byYear = $bankMetrics->groupBy('financial_year_label')->sortBy(function (Collection $items) {
                return $items->first()?->period_end?->format('Y-m-d') ?? '';
            });

            $yearsData = [];
            $prevTotalAssets = null;
            $prevNetProfit = null;
            $prevTotalDeposits = null;

            foreach ($byYear as $fyLabel => $items) {
                $lookup = $items->keyBy(fn (FinancialMetric $m) => $m->metricDefinition->code);
                // Figures can be stored in different scales, so bring them to one before dividing them.
                $inThousands = function (string $code) use ($lookup): ?string {
                    $metric = $lookup->get($code);

                    return $metric === null ? null : $this->calculator->convertSameCurrencyScale(
                        (string) $metric->value_numeric, $metric->unit_scale, 'thousands'
                    );
                };
                $assets = $inThousands('total_assets');
                $deposits = $inThousands('total_deposits');
                $loans = $inThousands('loans_and_advances');
                $netProfit = $inThousands('net_profit');
                $equity = $inThousands('total_equity');
                $opInc = $inThousands('operating_income');
                $opExp = $inThousands('operating_expenses');

                $sample = $items->first();
                $yearsData[] = [
                    'financial_year_label' => $fyLabel,
                    'period_start' => $sample?->period_start?->format('Y-m-d'),
                    'period_end' => $sample?->period_end?->format('Y-m-d'),
                    'currency_code' => $sample?->currency_code ?? $bank->currency_code,
                    'unit_scale' => $sample?->unit_scale ?? 'thousands',
                    'reporting_basis' => $sample?->reporting_basis ?? 'bank_only',
                    'metrics' => $items->mapWithKeys(fn (FinancialMetric $m) => [
                        $m->metricDefinition->code => [
                            'value' => (float) $m->value_numeric,
                            'raw_value' => $m->value_numeric,
                            'unit_type' => $m->metricDefinition->unit_type,
                            'currency_code' => $m->currency_code,
                            'unit_scale' => $m->unit_scale,
                            'value_type' => $m->value_type,
                            'verification_status' => $m->verification_status,
                            'evidence' => $m->evidence->map(fn ($e) => [
                                'annual_report_id' => $e->annual_report_id,
                                'page_number' => $e->page_number,
                                'table_name' => $e->table_name,
                                'original_label' => $e->original_label,
                                'raw_value_text' => $e->raw_value_text,
                            ])->values()->all(),
                        ],
                    ])->all(),
                    'derived_calculations' => [
                        'assets_yoy_growth_pct' => $this->calculator->yoyGrowth($assets, $prevTotalAssets),
                        'deposits_yoy_growth_pct' => $this->calculator->yoyGrowth($deposits, $prevTotalDeposits),
                        'net_profit_yoy_growth_pct' => $this->calculator->yoyGrowth($netProfit, $prevNetProfit),
                        'loan_to_deposit_ratio_pct' => $this->calculator->loanToDepositRatio($loans, $deposits),
                        'cost_to_income_ratio_pct' => $this->calculator->costToIncomeRatio($opExp, $opInc),
                        'roa_computed_pct' => $this->calculator->returnOnAssets($netProfit, $assets),
                        'roe_computed_pct' => $this->calculator->returnOnEquity($netProfit, $equity),
                    ],
                ];

                $prevTotalAssets = $assets;
                $prevTotalDeposits = $deposits;
                $prevNetProfit = $netProfit;
            }

            $seriesByBank[] = [
                'bank' => [
                    'id' => $bank->id,
                    'slug' => $bank->slug,
                    'name' => $bank->name,
                    'short_name' => $bank->short_name,
                    'country' => $bank->country,
                    'currency_code' => $bank->currency_code,
                ],
                'periods' => $yearsData,
            ];
        }

        $registeredBanks = $banks->map(fn (Bank $bank): array => [
            'id' => $bank->id,
            'slug' => $bank->slug,
            'name' => $bank->name,
            'short_name' => $bank->short_name,
            'country' => $bank->country,
            'currency_code' => $bank->currency_code,
            'annual_reports_count' => (int) ($bank->annual_reports_count ?? 0),
            'verified_reports_count' => (int) ($bank->verified_reports_count ?? 0),
            'pending_reports_count' => (int) ($bank->pending_reports_count ?? 0),
            'has_verified_metrics' => isset($verifiedBankIds[$bank->id]),
        ])->values()->all();

        return [
            'banks_count' => $banks->count(),
            'comparability' => $this->calculator->assessComparability($metrics),
            'metric_definitions' => $definitions,
            'registered_banks' => $registeredBanks,
            'series_by_bank' => $seriesByBank,
        ];
    }

    /**
     * Build a multi-bank comparison payload with explicit currency/basis compatibility guards.
     *
     * @param  array<int, string>  $bankSlugs
     * @param  array<int, string>  $metricCodes
     * @param  array<int, string>  $years
     * @return array<string, mixed>
     */
    public function buildComparison(array $bankSlugs, array $metricCodes = [], array $years = []): array
    {
        $metrics = $this->queryMetrics([
            'bank_slugs' => $bankSlugs,
            'metric_codes' => $metricCodes,
            'years' => $years,
        ]);

        $comparability = $this->calculator->assessComparability($metrics);

        $rows = $metrics->map(fn (FinancialMetric $m): array => [
            'bank_slug' => $m->bank->slug,
            'bank_name' => $m->bank->short_name,
            'annual_report_id' => $m->annual_report_id,
            'report_title' => $m->annualReport->title,
            'financial_year_label' => $m->financial_year_label,
            'period_end' => $m->period_end?->format('Y-m-d'),
            'metric_code' => $m->metricDefinition->code,
            'metric_name' => $m->metricDefinition->name,
            'unit_type' => $m->metricDefinition->unit_type,
            'value' => (float) $m->value_numeric,
            'currency_code' => $m->currency_code,
            'unit_scale' => $m->unit_scale,
            'reporting_basis' => $m->reporting_basis,
            'value_type' => $m->value_type,
            'verification_status' => $m->verification_status,
            'evidence_pages' => $m->evidence->pluck('page_number')->values()->all(),
        ])->values()->all();

        return [
            'comparability' => $comparability,
            'rows' => $rows,
        ];
    }
}
