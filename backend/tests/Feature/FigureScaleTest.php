<?php

namespace Tests\Feature;

use App\Models\FinancialMetric;
use App\Models\ReportPage;
use App\Services\Financial\FinancialDataService;
use App\Services\Reports\CandidateMetricExtractorService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\BuildsCorpus;
use Tests\TestCase;

class FigureScaleTest extends TestCase
{
    use BuildsCorpus, RefreshDatabase;

    private const STATEMENT = "Statement of Financial Position\n%s\nTotal assets 59,200,783";

    /**
     * @param  array<int, string>  $pages
     * @param  array<int, mixed>  $tables
     */
    private function extract(array $pages, string $reportScale = 'unknown', array $tables = []): FinancialMetric
    {
        $this->defineMetric('total_assets');
        $report = $this->makeReport($this->makeBank(), 'private', ['unit_scale' => $reportScale]);
        foreach ($pages as $number => $text) {
            ReportPage::create(['annual_report_id' => $report->id, 'page_number' => $number, 'text_content' => $text, 'tables_json' => $tables, 'extraction_method' => 'pymupdf']);
        }
        app(CandidateMetricExtractorService::class)->extractCandidates($report);

        return FinancialMetric::sole();
    }

    /** @return array<string, array{string, string}> */
    public static function headings(): array
    {
        return [
            'opening quote, as printed by Co-op Bank Kenya' => ['KShs‘000', 'thousands'],
            'closing quote and space' => ['KShs ’000', 'thousands'],
            'straight quote' => ["Birr '000", 'thousands'],
            'words' => ['(in thousands of ETB)', 'thousands'],
            'full stop and word' => ['KShs. Million', 'millions'],
            'abbreviation' => ['KES bn', 'billions'],
            'in currency millions' => ['in KShs millions', 'millions'],
            'two scales on one page' => ["KShs. Million\nKShs’000", 'unknown'],
            'an amount is not a heading' => ['A fee of KES 000,500 and 5 million customers', 'unknown'],
            'nothing stated' => ['', 'unknown'],
        ];
    }

    #[DataProvider('headings')]
    public function test_scale_is_read_from_the_page_heading(string $heading, string $expected): void
    {
        $this->assertSame($expected, $this->extract([1 => sprintf(self::STATEMENT, $heading)])->unit_scale);
    }

    public function test_other_pages_do_not_change_a_figures_scale(): void
    {
        $figure = $this->extract([
            49 => "Key Outcome Indicator\nTraining spend (in millions)\n73",
            75 => sprintf(self::STATEMENT, 'KShs‘000'),
            90 => 'Staff costs in millions',
        ]);

        $this->assertSame('thousands', $figure->unit_scale);
    }

    public function test_report_scale_fills_a_gap_and_a_conflict_is_flagged(): void
    {
        $this->assertSame('millions', $this->extract([1 => sprintf(self::STATEMENT, '')], 'millions')->unit_scale);

        FinancialMetric::sole()->annualReport->bank->delete();
        $conflict = $this->extract([1 => sprintf(self::STATEMENT, "ETB '000")], 'units');
        $this->assertSame('thousands', $conflict->unit_scale);
        $this->assertStringContainsString('report details say units', $conflict->notes);
    }

    public function test_a_table_heading_beats_the_rest_of_the_page(): void
    {
        $table = ['table_index' => 0, 'headers' => ['Item', "2023 ETB'000"], 'rows' => [['Total assets', '59,200,783']]];

        $this->assertSame('thousands', $this->extract([1 => 'Highlights in millions'], 'unknown', [$table])->unit_scale);
    }

    public function test_a_figure_cannot_be_verified_until_its_scale_is_known(): void
    {
        $figure = $this->extract([1 => sprintf(self::STATEMENT, '')]);
        $this->actingAsApi($this->makeUser('reviewer'));
        $verify = fn (array $extra = []) => $this->patchJson("/api/v1/financial-metrics/{$figure->id}/verify", $extra + ['verification_status' => 'verified']);

        $verify()->assertStatus(422)->assertJsonValidationErrors('unit_scale');
        $this->assertSame('pending_review', $figure->fresh()->verification_status);
        $verify(['unit_scale' => 'thousands'])->assertOk();
    }

    public function test_growth_and_ratios_compare_figures_in_the_same_scale(): void
    {
        $bank = $this->makeBank();
        $first = $this->makePublishedReport($bank, 'y2022', ['financial_year_label' => '2022']);
        $second = $this->makePublishedReport($bank, 'y2023');
        $this->makeMetric($first, 'total_assets', '1000000', 'verified', ['period_end' => '2022-12-31']);
        $this->makeMetric($second, 'total_assets', '1100', 'verified', ['period_end' => '2023-12-31', 'unit_scale' => 'millions']);
        $this->makeMetric($second, 'net_profit', '22000', 'verified', ['period_end' => '2023-12-31']);

        $period = app(FinancialDataService::class)->buildOverview('zemen-bank')['series_by_bank'][0]['periods'][1];

        $this->assertSame(10.0, $period['derived_calculations']['assets_yoy_growth_pct']['value']);
        $this->assertSame(2.0, $period['derived_calculations']['roa_computed_pct']['value']);
        // The stored figure itself is still reported exactly as printed.
        $this->assertSame([1100.0, 'millions'], [$period['metrics']['total_assets']['value'], $period['metrics']['total_assets']['unit_scale']]);
    }
}
