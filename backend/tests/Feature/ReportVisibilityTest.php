<?php

namespace Tests\Feature;

use App\Models\AnnualReport;
use App\Models\IngestionJob;
use App\Models\ReportPage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\BuildsCorpus;
use Tests\TestCase;

class ReportVisibilityTest extends TestCase
{
    use BuildsCorpus, RefreshDatabase;

    private const SECRET = 'PRIVATEMARKER';

    private function privateReport(array $overrides = []): AnnualReport
    {
        $report = $this->makeReport($this->makeBank(), 'private', $overrides + [
            'title' => self::SECRET.' title', 'original_filename' => self::SECRET.'.pdf', 'stored_filename' => self::SECRET.'-stored.pdf',
        ]);
        ReportPage::create(['annual_report_id' => $report->id, 'page_number' => 1, 'text_content' => self::SECRET.' strategy outlook', 'extraction_method' => 'pymupdf']);
        $this->makeChunk($report, 1, self::SECRET.' strategy outlook', true);
        $this->makeMetric($report, 'total_assets', '777');
        IngestionJob::create(['annual_report_id' => $report->id, 'job_type' => 'full_pipeline', 'status' => 'failed', 'attempts' => 1, 'progress_percent' => 0, 'error_message' => self::SECRET]);

        return $report;
    }

    /** @return array<string, array{array<string, mixed>}> */
    public static function privateStates(): array
    {
        return [
            'waiting for review' => [[]],
            'verified but not published' => [['verification_status' => 'verified']],
            'published then rejected' => [['verification_status' => 'rejected', 'published_at' => '2026-01-01']],
        ];
    }

    /**
     * Walks every GET route, so a new endpoint is covered without editing this test.
     *
     * @param  array<string, mixed>  $state
     */
    #[DataProvider('privateStates')]
    public function test_guest_and_viewer_reach_no_private_content_through_any_get_route(array $state): void
    {
        $this->fakeAi();
        $report = $this->privateReport($state);
        $job = $report->ingestionJobs()->first();
        $viewer = $this->makeUser('viewer');

        $uris = collect(Route::getRoutes()->getRoutes())
            ->filter(fn ($route) => in_array('GET', $route->methods(), true) && str_starts_with($route->uri(), 'api/v1'))
            ->map(fn ($route) => '/'.str_replace(
                ['{report}', '{page}', '{bank}', '{job}', '{conversation}'],
                [$report->report_key, '1', 'zemen-bank', (string) $job->id, '1'],
                $route->uri(),
            ).'?q=strategy&banks=zemen-bank');
        $this->assertGreaterThan(15, $uris->count());

        foreach ([false, true] as $signedIn) {
            $signedIn ? $this->actingAsApi($viewer) : $this->asGuest();
            foreach ($uris as $uri) {
                $this->assertStringNotContainsString('{', $uri);
                $this->assertStringNotContainsString(self::SECRET, (string) $this->getJson($uri)->getContent(), $uri);
            }
        }
    }

    #[DataProvider('privateStates')]
    public function test_guest_chat_never_uses_a_private_report(array $state): void
    {
        $this->privateReport($state);

        foreach ([false, true] as $embeddingsFail) {
            $this->fakeAi('Answer.', $embeddingsFail);
            foreach (['Explain the strategy outlook', 'What are total assets?'] as $question) {
                $response = $this->postJson('/api/v1/chat', ['question' => $question])->assertOk();
                $this->assertStringNotContainsString(self::SECRET, $response->getContent().implode('', $this->prompts));
            }
        }
    }

    public function test_owner_can_ask_about_their_own_private_report_but_another_uploader_cannot(): void
    {
        $owner = $this->makeUser('uploader');
        $this->privateReport(['uploaded_by' => $owner->id]);
        $this->fakeAi();

        $this->actingAsApi($this->makeUser('uploader', '2'))->postJson('/api/v1/chat', ['question' => 'Explain the strategy outlook'])->assertOk();
        $this->assertStringNotContainsString(self::SECRET, implode('', $this->prompts));

        $this->actingAsApi($owner)->postJson('/api/v1/chat', ['question' => 'Explain the strategy outlook'])->assertOk();
        $this->assertStringContainsString(self::SECRET, implode('', $this->prompts));
    }

    public function test_only_a_reviewer_publishes_and_only_after_verification(): void
    {
        Storage::fake('reports_private');
        Storage::disk('reports_private')->put('private-stored.pdf', '%PDF-1.4');
        $owner = $this->makeUser('uploader');
        $reviewer = $this->makeUser('reviewer');
        $report = $this->makeReport($this->makeBank(), 'private', ['uploaded_by' => $owner->id]);
        $rejected = $this->makeMetric($report, 'net_profit', '5', 'rejected');
        $figure = $this->makeMetric($report, 'total_assets', '777', 'pending_review');

        $this->postJson('/api/v1/reports/private/publish')->assertStatus(401);
        $this->actingAsApi($owner)->postJson('/api/v1/reports/private/publish')->assertStatus(403);
        $this->actingAsApi($reviewer)->postJson('/api/v1/reports/private/publish')->assertStatus(422);

        // Verifying the last open figure must not expose anything by itself.
        $this->patchJson("/api/v1/financial-metrics/{$figure->id}/verify", ['verification_status' => 'verified'])
            ->assertOk()->assertJsonPath('report_verification_status', 'verified');
        $this->asGuest()->getJson('/api/v1/reports/private/pdf')->assertStatus(403);
        $this->assertSame([], $this->getJson('/api/v1/comparisons?banks=zemen-bank')->json('rows'));

        $this->actingAsApi($reviewer)->postJson('/api/v1/reports/private/publish')->assertOk()->assertJsonPath('data.is_public', true);
        $publishedAt = $report->fresh()->published_at;
        $this->travel(1)->hours();
        $this->postJson('/api/v1/reports/private/publish')->assertOk();
        $this->assertEquals($publishedAt, $report->fresh()->published_at);

        $this->asGuest()->get('/api/v1/reports/private/pdf')->assertOk();
        $this->assertCount(1, $this->getJson('/api/v1/comparisons?banks=zemen-bank')->json('rows'));
        // The rejected figure stays internal.
        $this->assertSame(['total_assets'], array_column($this->getJson('/api/v1/reports/private/metrics')->json('metrics'), 'metric_code'));

        // Reopening a figure withdraws the report, and verifying it again does not republish it.
        $this->actingAsApi($reviewer);
        $this->patchJson("/api/v1/financial-metrics/{$figure->id}/verify", ['verification_status' => 'needs_clarification'])->assertOk();
        $this->patchJson("/api/v1/financial-metrics/{$figure->id}/verify", ['verification_status' => 'verified'])->assertOk();
        $this->asGuest()->getJson('/api/v1/reports/private')->assertStatus(403);

        $this->actingAsApi($reviewer)->postJson('/api/v1/reports/private/publish')->assertOk();
        $this->deleteJson('/api/v1/reports/private/publish')->assertOk()->assertJsonPath('data.is_public', false);
        $this->asGuest()->getJson('/api/v1/reports/private')->assertStatus(403);
        $this->assertSame('rejected', $rejected->fresh()->verification_status);
    }

    public function test_seeded_reports_without_an_index_date_stay_public_and_searchable(): void
    {
        $this->fakeAi();
        $seeded = $this->makeReport($this->makeBank(), 'seeded', ['source_type' => 'seeded', 'verification_status' => 'verified', 'indexed_at' => null]);
        $this->makeChunk($seeded, 4, 'strategy outlook', true);

        $this->getJson('/api/v1/reports/seeded')->assertOk();
        $this->postJson('/api/v1/chat', ['question' => 'Explain the strategy outlook'])->assertOk();
        $this->assertStringContainsString('Title seeded', implode('', $this->prompts));
    }

    public function test_duplicate_upload_hides_another_users_private_report(): void
    {
        Storage::fake('reports_private');
        Queue::fake();
        $owner = $this->makeUser('uploader');
        $body = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n";
        $report = $this->privateReport(['uploaded_by' => $owner->id, 'sha256' => hash('sha256', $body)]);
        $upload = fn () => $this->post('/api/v1/reports/upload', [
            'bank_id' => $report->bank_id, 'file' => UploadedFile::fake()->createWithContent('a.pdf', $body),
        ], ['Accept' => 'application/json'])->assertStatus(409)->assertJsonPath('status', 'duplicate');

        $this->actingAsApi($this->makeUser('uploader', '2'));
        $this->assertStringNotContainsString(self::SECRET, $upload()->getContent());

        $this->actingAsApi($owner);
        $upload()->assertJsonPath('existing_report.report_key', 'private');
    }
}
