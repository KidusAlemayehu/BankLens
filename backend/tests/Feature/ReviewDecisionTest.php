<?php

namespace Tests\Feature;

use App\Models\FinancialMetric;
use App\Models\ReportPage;
use App\Services\Reports\CandidateMetricExtractorService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsCorpus;
use Tests\TestCase;

class ReviewDecisionTest extends TestCase
{
    use BuildsCorpus, RefreshDatabase;

    public function test_extracting_again_keeps_every_reviewer_decision_and_refreshes_the_rest(): void
    {
        $report = $this->makeReport($this->makeBank());
        ReportPage::create(['annual_report_id' => $report->id, 'page_number' => 1, 'extraction_method' => 'pymupdf',
            'text_content' => "Statement of Financial Position in thousands\nTotal assets 59,200,783"]);
        $this->defineMetric('total_assets');

        foreach (['verified', 'rejected', 'needs_clarification'] as $decision) {
            FinancialMetric::query()->delete();
            $this->makeMetric($report, 'total_assets', '1', $decision, ['notes' => 'Reviewer note']);
            app(CandidateMetricExtractorService::class)->extractCandidates($report);

            $figure = FinancialMetric::sole();
            $this->assertSame([$decision, '1.0000', 'Reviewer note'], [$figure->verification_status, $figure->value_numeric, $figure->notes]);
        }

        FinancialMetric::query()->delete();
        $this->makeMetric($report, 'total_assets', '1', 'pending_review');
        app(CandidateMetricExtractorService::class)->extractCandidates($report);
        $this->assertSame('59200783.0000', FinancialMetric::sole()->value_numeric);
    }

    public function test_metadata_edits_reach_only_unreviewed_figures_and_only_changed_fields(): void
    {
        $report = $this->makeReport($this->makeBank(), 'private', ['unit_scale' => 'units']);
        $open = $this->makeMetric($report, 'total_assets', '1', 'pending_review', ['unit_scale' => 'millions']);
        $rejected = $this->makeMetric($report, 'net_profit', '1', 'rejected', ['unit_scale' => 'millions']);
        $this->actingAsApi($this->makeUser('reviewer'));

        $this->patchJson('/api/v1/reports/private/metadata', ['unit_scale' => 'units', 'financial_year_label' => '2024'])->assertOk();
        $this->assertSame(['2024', 'millions'], [$open->fresh()->financial_year_label, $open->fresh()->unit_scale]);
        $this->assertSame('2023', $rejected->fresh()->financial_year_label);

        $this->patchJson('/api/v1/reports/private/metadata', ['unit_scale' => 'thousands'])->assertOk();
        $this->assertSame(['thousands', 'millions'], [$open->fresh()->unit_scale, $rejected->fresh()->unit_scale]);
    }
}
