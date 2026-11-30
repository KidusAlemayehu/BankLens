<?php

namespace Tests\Unit;

use App\Models\Bank;
use App\Models\FinancialMetric;
use App\Models\MetricDefinition;
use App\Services\Financial\FinancialCalculatorService;
use Illuminate\Support\Collection;
use PHPUnit\Framework\TestCase;

class FinancialCalculatorServiceTest extends TestCase
{
    private FinancialCalculatorService $calc;

    protected function setUp(): void
    {
        parent::setUp();
        $this->calc = new FinancialCalculatorService;
    }

    public function test_yoy_growth_handles_standard_and_edge_cases(): void
    {
        $ok = $this->calc->yoyGrowth('59200783', '47784520');
        $this->assertSame(23.89, $ok['value']);
        $this->assertSame('ok', $ok['status']);

        $zero = $this->calc->yoyGrowth('100', '0');
        $this->assertNull($zero['value']);
        $this->assertSame('division_by_zero', $zero['status']);

        $negBase = $this->calc->yoyGrowth('100', '-50');
        $this->assertNull($negBase['value']);
        $this->assertSame('negative_base_period', $negBase['status']);

        $missing = $this->calc->yoyGrowth('100', null);
        $this->assertNull($missing['value']);
        $this->assertSame('missing_period', $missing['status']);
    }

    public function test_ratios_compute_deterministically_with_guards(): void
    {
        $ldr = $this->calc->loanToDepositRatio('35630149', '43094736');
        $this->assertSame(82.68, $ldr['value']);
        $this->assertSame('ok', $ldr['status']);

        $cir = $this->calc->costToIncomeRatio('2449924', '6034306');
        $this->assertSame(40.6, $cir['value']);

        $roaNegProfit = $this->calc->returnOnAssets('-150', '1000');
        $this->assertSame(-15.0, $roaNegProfit['value']);
        $this->assertSame('ok', $roaNegProfit['status']);

        $zeroDen = $this->calc->loanToDepositRatio('100', '0');
        $this->assertNull($zeroDen['value']);
        $this->assertSame('division_by_zero', $zeroDen['status']);
    }

    public function test_same_currency_scale_conversion_and_comparability_guard(): void
    {
        $this->assertSame(59.2008, $this->calc->convertSameCurrencyScale(59200.783, 'thousands', 'millions'));
        $this->assertNull($this->calc->convertSameCurrencyScale(100, 'invalid_scale', 'millions'));

        $etbDef = new MetricDefinition(['unit_type' => 'currency']);
        $m1 = new FinancialMetric(['currency_code' => 'ETB', 'reporting_basis' => 'bank_only']);
        $m1->setRelation('metricDefinition', $etbDef);
        $m2 = new FinancialMetric(['currency_code' => 'KES', 'reporting_basis' => 'consolidated']);
        $m2->setRelation('metricDefinition', $etbDef);

        $comp = $this->calc->assessComparability(new Collection([$m1, $m2]));
        $this->assertFalse($comp['comparable']);
        $this->assertStringContainsString('ETB, KES', (string) $comp['reason']);
        $this->assertStringContainsString('bank_only, consolidated', (string) $comp['reason']);
    }
}
