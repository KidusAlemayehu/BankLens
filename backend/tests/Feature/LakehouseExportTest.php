<?php

namespace Tests\Feature;

use App\Models\ReportPage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Tests\Support\BuildsCorpus;
use Tests\TestCase;

class LakehouseExportTest extends TestCase
{
    use BuildsCorpus;
    use RefreshDatabase;

    public function test_export_excludes_private_uploads_and_unverified_metrics(): void
    {
        $bank = $this->makeBank();
        $publicReport = $this->makeReport($bank, 'public-seeded', [
            'source_type' => 'seeded',
            'verification_status' => 'verified',
        ]);
        $privateReport = $this->makeReport($bank, 'private-upload', [
            'source_type' => 'user_uploaded',
            'verification_status' => 'verified',
            'published_at' => null,
        ]);

        ReportPage::create([
            'annual_report_id' => $publicReport->id,
            'page_number' => 1,
            'text_content' => 'Public page text',
            'extraction_method' => 'pymupdf',
            'char_count' => 16,
        ]);
        ReportPage::create([
            'annual_report_id' => $privateReport->id,
            'page_number' => 1,
            'text_content' => 'Private confidential text',
            'extraction_method' => 'pymupdf',
            'char_count' => 25,
        ]);

        $this->makeMetric($publicReport, 'total_assets', '1000', 'verified');
        $this->makeMetric($publicReport, 'net_profit', '200', 'pending_review');
        $this->makeMetric($privateReport, 'total_assets', '9999', 'verified');

        $outDir = sys_get_temp_dir().'/banklens-lakehouse-test-'.uniqid();

        try {
            $this->artisan('banklens:export-lakehouse', ['--out' => $outDir])->assertExitCode(0);

            $reportsJson = (string) file_get_contents($outDir.'/reports.jsonl');
            $pagesJson = (string) file_get_contents($outDir.'/pages.jsonl');
            $metricsJson = (string) file_get_contents($outDir.'/metrics.jsonl');

            $this->assertStringContainsString('public-seeded', $reportsJson);
            $this->assertStringNotContainsString('private-upload', $reportsJson);

            $this->assertStringContainsString('Public page text', $pagesJson);
            $this->assertStringNotContainsString('Private confidential text', $pagesJson);

            $this->assertStringContainsString('total_assets', $metricsJson);
            $this->assertStringNotContainsString('net_profit', $metricsJson);
            $this->assertStringNotContainsString('9999', $metricsJson);
        } finally {
            File::deleteDirectory($outDir);
        }
    }
}
