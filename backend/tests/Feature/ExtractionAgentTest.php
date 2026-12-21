<?php

namespace Tests\Feature;

use App\Models\FinancialMetric;
use App\Models\ReportPage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsCorpus;
use Tests\TestCase;

class ExtractionAgentTest extends TestCase
{
    use BuildsCorpus;
    use RefreshDatabase;

    public function test_reviewer_can_run_agent_and_proposals_remain_pending_review(): void
    {
        $bank = $this->makeBank();
        $this->defineMetric('total_assets');
        $report = $this->makeReport($bank, 'agent-test-report', [
            'source_type' => 'user_uploaded',
            'verification_status' => 'pending_review',
        ]);

        ReportPage::create([
            'annual_report_id' => $report->id,
            'page_number' => 3,
            'text_content' => "Statement of Financial Position\nTotal Assets 48,615,300",
            'extraction_method' => 'pymupdf',
            'char_count' => 56,
        ]);

        $viewer = $this->makeUser('viewer');
        $this->actingAsApi($viewer)
            ->postJson("/api/v1/reports/{$report->report_key}/agent-propose", ['fake' => true])
            ->assertStatus(403);

        $reviewer = $this->makeUser('reviewer');
        $this->actingAsApi($reviewer)
            ->postJson("/api/v1/reports/{$report->report_key}/agent-propose", ['fake' => true])
            ->assertOk()
            ->assertJsonPath('proposals_count', 1);

        $metric = FinancialMetric::with('evidence')
            ->where('annual_report_id', $report->id)
            ->firstOrFail();

        $this->assertSame('pending_review', $metric->verification_status);
        $this->assertSame('agent_proposal', $metric->evidence->first()?->extraction_method);
        $this->assertStringContainsString('AI Proposal:', (string) $metric->notes);
    }
}
