<?php

namespace App\Services\Financial;

use App\Models\FinancialMetric;
use Illuminate\Support\Collection;

class FinancialCalculatorService
{
    private const SCALE_TO_UNITS = [
        'units' => 1.0,
        'thousands' => 1_000.0,
        'millions' => 1_000_000.0,
        'billions' => 1_000_000_000.0,
    ];

    /**
     * Compute year-over-year percentage growth deterministically.
     *
     * @return array{value: float|null, formula: string, status: string, inputs: array<string, mixed>}
     */
    public function yoyGrowth(?string $currentValue, ?string $previousValue): array
    {
        $formula = '((current_period - previous_period) / previous_period) * 100';

        if ($currentValue === null || $previousValue === null) {
            return [
                'value' => null,
                'formula' => $formula,
                'status' => 'missing_period',
                'inputs' => ['current' => $currentValue, 'previous' => $previousValue],
            ];
        }

        $curr = (float) $currentValue;
        $prev = (float) $previousValue;

        if (abs($prev) < 1e-9) {
            return [
                'value' => null,
                'formula' => $formula,
                'status' => 'division_by_zero',
                'inputs' => ['current' => $curr, 'previous' => $prev],
            ];
        }

        if ($prev < 0) {
            return [
                'value' => null,
                'formula' => $formula,
                'status' => 'negative_base_period',
                'inputs' => ['current' => $curr, 'previous' => $prev],
            ];
        }

        $growth = (($curr - $prev) / $prev) * 100.0;

        return [
            'value' => round($growth, 2),
            'formula' => $formula,
            'status' => 'ok',
            'inputs' => ['current' => $curr, 'previous' => $prev],
        ];
    }

    /**
     * Compute a percentage ratio (numerator / denominator * 100) with zero/negative guards.
     *
     * @return array{value: float|null, formula: string, status: string, inputs: array<string, mixed>}
     */
    public function percentageRatio(
        ?string $numerator,
        ?string $denominator,
        string $formulaLabel,
        bool $allowNegativeNumerator = false
    ): array {
        if ($numerator === null || $denominator === null) {
            return [
                'value' => null,
                'formula' => $formulaLabel,
                'status' => 'missing_input',
                'inputs' => ['numerator' => $numerator, 'denominator' => $denominator],
            ];
        }

        $num = (float) $numerator;
        $den = (float) $denominator;

        if (abs($den) < 1e-9 || $den < 0) {
            return [
                'value' => null,
                'formula' => $formulaLabel,
                'status' => $den < 0 ? 'negative_denominator' : 'division_by_zero',
                'inputs' => ['numerator' => $num, 'denominator' => $den],
            ];
        }

        if (! $allowNegativeNumerator && $num < 0) {
            return [
                'value' => round(($num / $den) * 100.0, 2),
                'formula' => $formulaLabel,
                'status' => 'negative_numerator',
                'inputs' => ['numerator' => $num, 'denominator' => $den],
            ];
        }

        return [
            'value' => round(($num / $den) * 100.0, 2),
            'formula' => $formulaLabel,
            'status' => 'ok',
            'inputs' => ['numerator' => $num, 'denominator' => $den],
        ];
    }

    public function loanToDepositRatio(?string $loans, ?string $deposits): array
    {
        return $this->percentageRatio(
            $loans,
            $deposits,
            '(total_loans_and_advances / total_deposits) * 100'
        );
    }

    public function costToIncomeRatio(?string $operatingExpenses, ?string $operatingIncome): array
    {
        return $this->percentageRatio(
            $operatingExpenses,
            $operatingIncome,
            '(operating_expenses / operating_income) * 100'
        );
    }

    public function returnOnAssets(?string $netProfit, ?string $totalAssets): array
    {
        return $this->percentageRatio(
            $netProfit,
            $totalAssets,
            '(net_profit / total_assets) * 100',
            allowNegativeNumerator: true
        );
    }

    public function returnOnEquity(?string $netProfit, ?string $totalEquity): array
    {
        return $this->percentageRatio(
            $netProfit,
            $totalEquity,
            '(net_profit / total_equity) * 100',
            allowNegativeNumerator: true
        );
    }

    /**
     * Normalize monetary scale ONLY within the exact same currency.
     */
    public function convertSameCurrencyScale(
        float $value,
        string $fromScale,
        string $toScale
    ): ?float {
        if (! isset(self::SCALE_TO_UNITS[$fromScale], self::SCALE_TO_UNITS[$toScale])) {
            return null;
        }

        if ($fromScale === $toScale) {
            return $value;
        }

        $units = $value * self::SCALE_TO_UNITS[$fromScale];

        return round($units / self::SCALE_TO_UNITS[$toScale], 4);
    }

    /**
     * Evaluate whether a collection of FinancialMetric rows can be directly compared numerically.
     *
     * @param  Collection<int, FinancialMetric>  $metrics
     * @return array{comparable: bool, currencies: array<int, string>, bases: array<int, string>, reason: string|null}
     */
    public function assessComparability(Collection $metrics): array
    {
        if ($metrics->isEmpty()) {
            return [
                'comparable' => false,
                'currencies' => [],
                'bases' => [],
                'reason' => 'No verified financial metrics available for comparison.',
            ];
        }

        $currencies = $metrics->pluck('currency_code')->filter()->unique()->values()->all();
        $bases = $metrics->pluck('reporting_basis')->filter()->unique()->values()->all();

        // Ratio metrics (percentage) are dimensionless and remain comparable across currencies,
        // though reporting-basis differences and fiscal calendar mismatches should still be surfaced.
        $nonRatioCurrencies = $metrics
            ->filter(fn (FinancialMetric $m) => ($m->metricDefinition?->unit_type ?? 'currency') === 'currency')
            ->pluck('currency_code')
            ->filter()
            ->unique()
            ->values()
            ->all();

        $reasons = [];
        if (count($nonRatioCurrencies) > 1) {
            $reasons[] = 'Different reporting currencies (' . implode(', ', $nonRatioCurrencies) . ') cannot be summed or ranked directly without a verified exchange-rate basis.';
        }
        if (count($bases) > 1) {
            $reasons[] = 'Mixed reporting bases (' . implode(', ', $bases) . '); consolidated group figures and bank-only figures are not strictly equivalent.';
        }

        return [
            'comparable' => count($nonRatioCurrencies) <= 1 && count($bases) <= 1,
            'currencies' => $currencies,
            'bases' => $bases,
            'reason' => $reasons === [] ? null : implode(' ', $reasons),
        ];
    }
}
