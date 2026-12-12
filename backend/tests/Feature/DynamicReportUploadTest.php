<?php

namespace Tests\Feature;

use App\Jobs\ProcessAnnualReport;
use App\Models\AnnualReport;
use App\Models\Bank;
use App\Models\FinancialMetric;
use App\Models\IngestionJob;
use App\Models\MetricDefinition;
use App\Models\ReportPage;
use App\Models\User;
use App\Services\Rag\Contracts\EmbeddingProvider;
use App\Services\Rag\Contracts\GenerationProvider;
use App\Services\Rag\Data\GenerationResult;
use App\Services\Rag\DocumentIndexer;
use App\Services\Reports\CandidateMetricExtractorService;
use App\Services\Reports\ReportIngestionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Tests\TestCase;

class DynamicReportUploadTest extends TestCase
{
    use RefreshDatabase;

    private function createUserWithRole(string $role, string $email): User
    {
        return User::create([
            'name' => ucfirst($role).' User',
            'email' => $email,
            'password' => Hash::make('BankLensSecret!2026'),
            'role' => $role,
        ]);
    }

    private function loginToken(User $user): string
    {
        $res = $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'BankLensSecret!2026',
        ]);

        $res->assertOk();

        return (string) $res->json('token');
    }

    private function seedBankAndDefinitions(): Bank
    {
        MetricDefinition::firstOrCreate(
            ['code' => 'total_assets'],
            [
                'name' => 'Total Assets',
                'category' => 'balance_sheet',
                'unit_type' => 'currency',
                'higher_is_better' => true,
                'is_derived' => false,
                'display_order' => 10,
            ]
        );
        MetricDefinition::firstOrCreate(
            ['code' => 'net_profit'],
            [
                'name' => 'Net Profit',
                'category' => 'income_statement',
                'unit_type' => 'currency',
                'higher_is_better' => true,
                'is_derived' => false,
                'display_order' => 60,
            ]
        );

        return Bank::create([
            'slug' => 'zemen-bank',
            'name' => 'Zemen Bank S.C.',
            'short_name' => 'Zemen Bank',
            'country' => 'Ethiopia',
            'currency_code' => 'ETB',
            'fiscal_year_end_month' => 6,
            'fiscal_year_end_day' => 30,
        ]);
    }

    private function fakePdfUpload(string $filename = 'report.pdf', string $bodySuffix = '1'): UploadedFile
    {
        $content = "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n% BankLens Test PDF {$bodySuffix}\n%%EOF\n";

        return UploadedFile::fake()->createWithContent($filename, $content);
    }

    public function test_seeded_reports_preserve_provenance_and_remain_accessible(): void
    {
        $bank = $this->seedBankAndDefinitions();
        $seeded = AnnualReport::create([
            'bank_id' => $bank->id,
            'report_key' => 'zemen-2023-24',
            'source_type' => AnnualReport::SOURCE_SEEDED,
            'title' => 'Zemen Bank S.C. Annual Report 2023/24',
            'financial_year_label' => '2023/24',
            'period_start' => '2023-07-01',
            'period_end' => '2024-06-30',
            'currency_code' => 'ETB',
            'unit_scale' => 'thousands',
            'reporting_basis' => 'bank_only',
            'audit_status' => 'audited',
            'local_path' => 'data/reports/zemen-bank/zemen_bank_2023_24.pdf',
            'sha256' => str_repeat('a', 64),
            'file_size_bytes' => 1024,
            'page_count' => 69,
            'extraction_status' => 'extracted',
            'verification_status' => 'verified',
        ]);

        $res = $this->getJson('/api/v1/reports?source_type=seeded');
        $res->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.report_key', 'zemen-2023-24')
            ->assertJsonPath('data.0.source_type', 'seeded');

        // Internal storage paths must never be exposed in API responses
        $json = $res->json('data.0');
        $this->assertArrayNotHasKey('local_path', $json);
        $this->assertArrayNotHasKey('stored_filename', $json);
        $this->assertArrayNotHasKey('storage_disk', $json);

        $detail = $this->getJson("/api/v1/reports/{$seeded->report_key}");
        $detail->assertOk()->assertJsonPath('data.source_type', 'seeded');
    }

    public function test_upload_requires_authentication_and_uploader_role_and_stores_privately(): void
    {
        Storage::fake('reports_private');
        Queue::fake();

        $bank = $this->seedBankAndDefinitions();
        $viewer = $this->createUserWithRole('viewer', 'viewer@banklens.local');
        $uploader = $this->createUserWithRole('uploader', 'analyst@banklens.local');
        $admin = $this->createUserWithRole('admin', 'admin@banklens.local');

        $viewerToken = $this->loginToken($viewer);
        $uploaderToken = $this->loginToken($uploader);
        $adminToken = $this->loginToken($admin);

        // Unauthenticated blocked
        $this->postJson('/api/v1/reports/upload', [
            'bank_id' => $bank->id,
            'file' => $this->fakePdfUpload(),
        ])->assertStatus(401);

        // Viewer role blocked from uploading
        $this->withToken($viewerToken)->post('/api/v1/reports/upload', [
            'bank_id' => $bank->id,
            'file' => $this->fakePdfUpload(),
        ], ['Accept' => 'application/json'])->assertStatus(403);

        // Valid upload by uploader succeeds with unknown metadata allowed
        $uploadRes = $this->withToken($uploaderToken)->post('/api/v1/reports/upload', [
            'bank_id' => $bank->id,
            'file' => $this->fakePdfUpload('zemen_fy25.pdf', 'unique-one'),
            'description' => 'Draft annual report awaiting review',
        ], ['Accept' => 'application/json']);

        $uploadRes->assertStatus(202)
            ->assertJsonPath('report.source_type', 'user_uploaded')
            ->assertJsonPath('report.extraction_status', 'queued')
            ->assertJsonPath('report.verification_status', 'pending_review')
            ->assertJsonPath('report.financial_year_label', 'Unknown')
            ->assertJsonPath('report.original_filename', 'zemen_fy25.pdf')
            ->assertJsonPath('job.status', 'queued');

        $reportId = (int) $uploadRes->json('report.id');
        $report = AnnualReport::findOrFail($reportId);

        $this->assertSame('reports_private', $report->storage_disk);
        $this->assertNotEmpty($report->stored_filename);
        Storage::disk('reports_private')->assertExists($report->stored_filename);
        $this->assertFileDoesNotExist(public_path('storage/'.$report->stored_filename));

        Queue::assertPushed(ProcessAnnualReport::class, fn (ProcessAnnualReport $job) => $job->annualReportId === $report->id);

        // Internal disk metadata omitted from JSON
        $reportPayload = $uploadRes->json('report');
        $this->assertArrayNotHasKey('local_path', $reportPayload);
        $this->assertArrayNotHasKey('stored_filename', $reportPayload);
        $this->assertArrayNotHasKey('storage_disk', $reportPayload);

        // Admin upload tags source_type = admin_uploaded
        $adminUpload = $this->withToken($adminToken)->post('/api/v1/reports/upload', [
            'bank_id' => $bank->id,
            'file' => $this->fakePdfUpload('zemen_admin.pdf', 'unique-two'),
            'financial_year_label' => '2025/26',
            'period_start' => '2025-07-01',
            'period_end' => '2026-06-30',
        ], ['Accept' => 'application/json']);

        $adminUpload->assertStatus(202)
            ->assertJsonPath('report.source_type', 'admin_uploaded');
    }

    public function test_upload_rejects_non_pdf_spoofed_extension_oversized_invalid_metadata_and_duplicate_sha256(): void
    {
        Storage::fake('reports_private');
        Queue::fake();

        config(['banklens.max_upload_bytes' => 2048]);

        $bank = $this->seedBankAndDefinitions();
        $uploader = $this->createUserWithRole('uploader', 'analyst@banklens.local');
        $token = $this->loginToken($uploader);

        // 1. Fake .pdf extension with HTML content (passes MIME or hits %PDF- check)
        $fakePdf = UploadedFile::fake()->createWithContent('malicious.pdf', '<html>not actually a pdf</html>');
        $this->withToken($token)->post('/api/v1/reports/upload', [
            'bank_id' => $bank->id,
            'file' => $fakePdf,
        ], ['Accept' => 'application/json'])->assertStatus(422);

        // 1b. Plain text renamed to .pdf fails MIME validation with a clear message
        $plainTextPdf = UploadedFile::fake()->createWithContent('fake.pdf', 'plain text')->mimeType('text/plain');
        $this->withToken($token)->post('/api/v1/reports/upload', [
            'bank_id' => $bank->id,
            'file' => $plainTextPdf,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['file' => 'The file must be a PDF document.']);

        // 2. Oversized file (> 2KB configured for this test)
        $largePdf = UploadedFile::fake()->createWithContent('huge.pdf', "%PDF-1.4\n".str_repeat('X', 4096));
        $this->withToken($token)->post('/api/v1/reports/upload', [
            'bank_id' => $bank->id,
            'file' => $largePdf,
        ], ['Accept' => 'application/json'])->assertStatus(422);

        // 3. Invalid period_end < period_start & invalid currency
        $this->withToken($token)->post('/api/v1/reports/upload', [
            'bank_id' => $bank->id,
            'file' => $this->fakePdfUpload('dates.pdf', 'dates'),
            'period_start' => '2025-06-30',
            'period_end' => '2024-07-01',
            'currency_code' => 'EURO1',
        ], ['Accept' => 'application/json'])->assertStatus(422)
            ->assertJsonValidationErrors(['period_end', 'currency_code']);

        // 4. Duplicate SHA-256 checksum rejected cleanly with 409
        $first = $this->fakePdfUpload('first.pdf', 'duplicate-body');
        $this->withToken($token)->post('/api/v1/reports/upload', [
            'bank_id' => $bank->id,
            'file' => $first,
        ], ['Accept' => 'application/json'])->assertStatus(202);

        $duplicate = $this->fakePdfUpload('renamed_copy.pdf', 'duplicate-body');
        $dupRes = $this->withToken($token)->post('/api/v1/reports/upload', [
            'bank_id' => $bank->id,
            'file' => $duplicate,
        ], ['Accept' => 'application/json']);

        $dupRes->assertStatus(409)
            ->assertJsonPath('status', 'duplicate')
            ->assertJsonPath('existing_report.original_filename', 'first.pdf');

        $this->assertSame(1, AnnualReport::count());
        $this->assertSame(1, IngestionJob::count());
    }

    public function test_dynamic_bank_registration_permissions_and_duplicate_normalization(): void
    {
        $this->seedBankAndDefinitions();
        $uploader = $this->createUserWithRole('uploader', 'analyst@banklens.local');
        $reviewer = $this->createUserWithRole('reviewer', 'reviewer@banklens.local');

        $uploaderToken = $this->loginToken($uploader);
        $reviewerToken = $this->loginToken($reviewer);

        // Uploader cannot register banks
        $this->withToken($uploaderToken)->postJson('/api/v1/banks', [
            'name' => 'Dashen Bank S.C.',
            'country' => 'Ethiopia',
            'currency_code' => 'ETB',
        ])->assertStatus(403);

        // Reviewer creates bank
        $createRes = $this->withToken($reviewerToken)->postJson('/api/v1/banks', [
            'name' => 'Dashen Bank S.C.',
            'short_name' => 'Dashen Bank',
            'country' => 'Ethiopia',
            'currency_code' => 'etb',
            'fiscal_year_end_month' => 6,
            'fiscal_year_end_day' => 30,
        ]);

        $createRes->assertStatus(201)
            ->assertJsonPath('data.slug', 'dashen-bank-sc')
            ->assertJsonPath('data.currency_code', 'ETB');

        // Normalized duplicate ("Dashen Bank SC" or "dashen bank s.c.") returns 409
        $this->withToken($reviewerToken)->postJson('/api/v1/banks', [
            'name' => 'Dashen Bank SC',
            'country' => 'Ethiopia',
            'currency_code' => 'ETB',
        ])->assertStatus(409);

        // Directory exposes new bank
        $this->getJson('/api/v1/banks')
            ->assertOk()
            ->assertJsonFragment(['slug' => 'dashen-bank-sc']);
    }

    public function test_private_report_pdf_authorization_and_metadata_confirmation(): void
    {
        Storage::fake('reports_private');
        Queue::fake();

        $bank = $this->seedBankAndDefinitions();
        $uploader = $this->createUserWithRole('uploader', 'analyst@banklens.local');
        $otherViewer = $this->createUserWithRole('viewer', 'viewer@banklens.local');
        $reviewer = $this->createUserWithRole('reviewer', 'reviewer@banklens.local');

        $uploaderToken = $this->loginToken($uploader);
        $viewerToken = $this->loginToken($otherViewer);
        $reviewerToken = $this->loginToken($reviewer);

        $upload = $this->withToken($uploaderToken)->post('/api/v1/reports/upload', [
            'bank_id' => $bank->id,
            'file' => $this->fakePdfUpload('private_draft.pdf', 'priv'),
        ], ['Accept' => 'application/json'])->assertStatus(202);

        $reportKey = (string) $upload->json('report.report_key');

        // Unauthenticated and viewer cannot view unverified private PDF or report details
        $this->flushHeaders();
        $this->getJson("/api/v1/reports/{$reportKey}")->assertStatus(403);
        $this->withToken($viewerToken)->getJson("/api/v1/reports/{$reportKey}")->assertStatus(403);
        $this->flushHeaders();
        $this->get("/api/v1/reports/{$reportKey}/pdf")->assertStatus(403);

        // Uploader and reviewer can access private PDF securely
        $this->withToken($uploaderToken)->get("/api/v1/reports/{$reportKey}/pdf")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
        $this->withToken($reviewerToken)->get("/api/v1/reports/{$reportKey}/pdf")
            ->assertOk();

        // Confirm metadata later via PATCH /metadata
        $this->withToken($uploaderToken)->patchJson("/api/v1/reports/{$reportKey}/metadata", [
            'financial_year_label' => '2025/26',
            'period_start' => '2025-07-01',
            'period_end' => '2026-06-30',
            'unit_scale' => 'thousands',
            'reporting_basis' => 'consolidated',
        ])->assertOk()
            ->assertJsonPath('data.financial_year_label', '2025/26')
            ->assertJsonPath('data.reporting_basis', 'consolidated');
    }

    public function test_candidate_extraction_verification_workflow_analytics_exclusion_and_rag_eligibility(): void
    {
        $bank = $this->seedBankAndDefinitions();
        $uploader = $this->createUserWithRole('uploader', 'analyst@banklens.local');
        $reviewer = $this->createUserWithRole('reviewer', 'reviewer@banklens.local');

        $uploaderToken = $this->loginToken($uploader);
        $reviewerToken = $this->loginToken($reviewer);

        // Mock EmbeddingProvider & GenerationProvider for deterministic RAG indexing + citation test
        $this->app->instance(EmbeddingProvider::class, new class implements EmbeddingProvider
        {
            public function embed(string $text, ?int $dimensions = null): array
            {
                return array_pad([0.1, 0.2, 0.3, 0.4], 768, 0.0);
            }

            public function embedBatch(array $texts, ?int $dimensions = null): array
            {
                return array_map(fn () => array_pad([0.1, 0.2, 0.3, 0.4], 768, 0.0), $texts);
            }

            public function modelName(): string
            {
                return 'mock-embed';
            }

            public function dimensions(): int
            {
                return 768;
            }
        });

        $this->app->instance(GenerationProvider::class, new class implements GenerationProvider
        {
            public function generate(string $systemPrompt, string $userPrompt, array $options = []): GenerationResult
            {
                return new GenerationResult(
                    text: 'Uploaded report states capital adequacy ratio reached 18.4% [SRC-1].',
                    model: 'mock-gemini',
                    promptTokens: 40,
                    outputTokens: 12,
                    latencyMs: 10,
                );
            }

            public function modelName(): string
            {
                return 'mock-gemini';
            }
        });

        $uploadedReport = AnnualReport::create([
            'bank_id' => $bank->id,
            'report_key' => 'upload-cand-test',
            'source_type' => AnnualReport::SOURCE_USER_UPLOADED,
            'uploaded_by' => $uploader->id,
            'title' => 'Zemen Bank Annual Report 2025/26',
            'financial_year_label' => '2025/26',
            'period_start' => '2025-07-01',
            'period_end' => '2026-06-30',
            'currency_code' => 'ETB',
            'unit_scale' => 'unknown',
            'reporting_basis' => 'bank_only',
            'audit_status' => 'pending_review',
            'sha256' => str_repeat('c', 64),
            'file_size_bytes' => 5000,
            'page_count' => 1,
            'extraction_status' => 'extracted',
            'verification_status' => 'pending_review',
        ]);

        ReportPage::create([
            'annual_report_id' => $uploadedReport->id,
            'page_number' => 14,
            'text_content' => 'Statement of Financial Position (in thousands of ETB). Basel liquidity ratio and capital adequacy ratio reached 18.4% in 2025/26.',
            'tables_json' => [
                [
                    'table_index' => 0,
                    'headers' => ['Item', 'Note', '2025/26'],
                    'rows' => [
                        ['Total Assets', '12', '85,400,000'],
                        ['Profit for the year', '18', '4,120,500'],
                    ],
                ],
            ],
            'has_tables' => true,
            'extraction_method' => 'pdfplumber',
        ]);

        // 1. Extract candidate metrics -> pending_review
        $count = app(CandidateMetricExtractorService::class)->extractCandidates($uploadedReport);
        $this->assertSame(2, $count);

        $assetsMetric = FinancialMetric::where('annual_report_id', $uploadedReport->id)
            ->whereHas('metricDefinition', fn ($q) => $q->where('code', 'total_assets'))
            ->firstOrFail();
        $profitMetric = FinancialMetric::where('annual_report_id', $uploadedReport->id)
            ->whereHas('metricDefinition', fn ($q) => $q->where('code', 'net_profit'))
            ->firstOrFail();

        $this->assertSame('pending_review', $assetsMetric->verification_status);
        $this->assertSame('85400000.0000', $assetsMetric->value_numeric);

        // 2. Unverified candidates MUST NOT appear in dashboard/comparisons analytics
        $dashBefore = $this->getJson('/api/v1/dashboard/overview?bank=zemen-bank')->assertOk();
        $this->assertSame([], $dashBefore->json('series_by_bank'));
        $compBefore = $this->getJson('/api/v1/comparisons?banks=zemen-bank&metrics=total_assets')->assertOk();
        $this->assertSame([], $compBefore->json('rows'));

        // 3. Index report before marking indexed_at -> still excluded from RAG until indexed_at IS NOT NULL
        app(DocumentIndexer::class)->indexReport($uploadedReport, true);

        $chatUnindexed = $this->postJson('/api/v1/chat', [
            'question' => 'What happened to capital adequacy ratio in 2025/26?',
            'bank_slug' => 'zemen-bank',
        ])->assertOk();
        $this->assertEmpty($chatUnindexed->json('message.citations'));

        // Indexing alone must not expose an unreviewed upload to guests.
        $uploadedReport->update(['extraction_status' => 'indexed', 'indexed_at' => now()]);
        $askAboutCapital = fn () => $this->flushHeaders()->postJson('/api/v1/chat', [
            'question' => 'What happened to capital adequacy ratio in 2025/26?',
            'bank_slug' => 'zemen-bank',
        ])->assertOk();
        $this->assertEmpty($askAboutCapital()->json('message.citations'));

        // 4. Uploader CANNOT verify metrics; Reviewer CAN verify or reject
        $this->withToken($uploaderToken)->patchJson("/api/v1/financial-metrics/{$assetsMetric->id}/verify", [
            'verification_status' => 'verified',
        ])->assertStatus(403);

        $this->withToken($reviewerToken)->patchJson("/api/v1/financial-metrics/{$assetsMetric->id}/verify", [
            'verification_status' => 'verified',
            'notes' => 'Matched against audited Balance Sheet p.14',
        ])->assertOk()
            ->assertJsonPath('metric.verification_status', 'verified')
            ->assertJsonPath('report_verification_status', 'pending_review');

        // Verify second metric -> report becomes verified, and verified KPI appears on dashboard
        $this->withToken($reviewerToken)->patchJson("/api/v1/financial-metrics/{$profitMetric->id}/verify", [
            'verification_status' => 'verified',
        ])->assertOk()
            ->assertJsonPath('report_verification_status', 'verified');

        // Verified is still private; the reviewer publishes it as a separate step.
        $this->assertSame([], $this->getJson('/api/v1/dashboard/overview?bank=zemen-bank')->json('series_by_bank'));
        $this->withToken($reviewerToken)->postJson("/api/v1/reports/{$uploadedReport->report_key}/publish")->assertOk();

        // Published -> the assistant cites the report and page
        $askAboutCapital()->assertJsonPath('message.citations.0.annual_report_id', $uploadedReport->id)
            ->assertJsonPath('message.citations.0.report_key', 'upload-cand-test')
            ->assertJsonPath('message.citations.0.page_number', 14);

        $dashAfter = $this->getJson('/api/v1/dashboard/overview?bank=zemen-bank')->assertOk();
        $this->assertEquals(
            85400000.0,
            $dashAfter->json('series_by_bank.0.periods.0.metrics.total_assets.value')
        );
        $compAfter = $this->getJson('/api/v1/comparisons?banks=zemen-bank&metrics=total_assets')->assertOk();
        $this->assertCount(1, $compAfter->json('rows'));

        // Rejecting report excludes it from RAG retrieval
        $this->withToken($reviewerToken)->patchJson("/api/v1/reports/{$uploadedReport->report_key}/verify", [
            'verification_status' => 'rejected',
        ])->assertOk()->assertJsonPath('data.verification_status', 'rejected');

        $chatRejected = $this->postJson('/api/v1/chat', [
            'question' => 'What happened to capital adequacy ratio in 2025/26?',
            'bank_slug' => 'zemen-bank',
        ])->assertOk();
        $this->assertEmpty($chatRejected->json('message.citations'));
    }

    public function test_process_annual_report_job_backoff_and_failure_status_recording(): void
    {
        $bank = $this->seedBankAndDefinitions();
        $report = AnnualReport::create([
            'bank_id' => $bank->id,
            'report_key' => 'upload-fail-test',
            'source_type' => AnnualReport::SOURCE_USER_UPLOADED,
            'title' => 'Broken Upload Test',
            'financial_year_label' => 'Unknown',
            'currency_code' => 'ETB',
            'unit_scale' => 'unknown',
            'reporting_basis' => 'unknown',
            'audit_status' => 'pending_review',
            'sha256' => str_repeat('d', 64),
            'file_size_bytes' => 256,
            'page_count' => 0,
            'extraction_status' => 'queued',
            'verification_status' => 'pending_review',
        ]);

        $jobRecord = IngestionJob::create([
            'annual_report_id' => $report->id,
            'job_type' => 'full_pipeline',
            'status' => 'queued',
            'attempts' => 0,
            'progress_percent' => 0,
        ]);

        $job = new ProcessAnnualReport($report->id, $jobRecord->id, false);
        $this->assertSame([15, 60, 180], $job->backoff);

        $mockIngestion = $this->createMock(ReportIngestionService::class);
        $mockIngestion->method('runPythonExtraction')
            ->willThrowException(new RuntimeException('Corrupted PDF xref stream'));
        $mockIngestion->expects($this->once())
            ->method('markJobFailed')
            ->willReturnCallback(function (IngestionJob $j, \Throwable $e, AnnualReport $r): void {
                $j->update(['status' => 'failed', 'error_message' => $e->getMessage()]);
                $r->update(['extraction_status' => 'failed']);
            });

        $this->expectException(RuntimeException::class);
        $job->handle(
            $mockIngestion,
            app(CandidateMetricExtractorService::class),
            app(DocumentIndexer::class)
        );
    }

    public function test_bootstrap_seeded_command_imports_missing_jsonl_and_is_idempotent(): void
    {
        $tmpRoot = sys_get_temp_dir().'/banklens_boot_'.uniqid();
        @mkdir($tmpRoot.'/reports', 0775, true);
        @mkdir($tmpRoot.'/extracted', 0775, true);

        file_put_contents($tmpRoot.'/reports/manifest.json', json_encode([
            [
                'report_id' => 'zemen-2023-24',
                'bank_slug' => 'zemen-bank',
                'bank_name' => 'Zemen Bank S.C.',
                'country' => 'Ethiopia',
                'currency_code' => 'ETB',
                'title' => 'Zemen Bank S.C. Annual Report 2023/24',
                'financial_year_label' => '2023/24',
                'period_start' => '2023-07-01',
                'period_end' => '2024-06-30',
                'source_url' => 'https://zemenbank.com/test.pdf',
                'local_path' => 'data/reports/zemen-bank/zemen_bank_2023_24.pdf',
                'sha256' => str_repeat('e', 64),
                'file_size_bytes' => 2048,
                'downloaded_at_utc' => '2026-11-29T00:00:00Z',
            ],
        ]));

        file_put_contents($tmpRoot.'/extracted/zemen-2023-24.jsonl', json_encode([
            'page_number' => 1,
            'text' => 'Independent Auditors Report on Zemen Bank S.C. financial statements for the period ended 30 June 2024. The financial statements present fairly the financial position, financial performance, and cash flows in accordance with International Financial Reporting Standards.',
            'tables' => [],
            'has_tables' => false,
            'extraction_method' => 'pymupdf',
            'char_count' => 260,
            'warnings' => [],
        ])."\n");

        config(['banklens.data_root' => $tmpRoot]);

        try {
            $this->artisan('banklens:bootstrap-seeded')
                ->assertExitCode(0);

            $report = AnnualReport::where('report_key', 'zemen-2023-24')->firstOrFail();
            $this->assertSame('indexed', $report->extraction_status);
            $this->assertSame(1, $report->pages()->count());
            $this->assertGreaterThan(0, $report->documentChunks()->count());
            $this->assertGreaterThanOrEqual(1, User::count());

            // Second run skips already-extracted reports cleanly
            $this->artisan('banklens:bootstrap-seeded')
                ->assertExitCode(0);
            $this->assertSame(1, $report->pages()->count());
        } finally {
            @unlink($tmpRoot.'/extracted/zemen-2023-24.jsonl');
            @unlink($tmpRoot.'/reports/manifest.json');
            @rmdir($tmpRoot.'/extracted');
            @rmdir($tmpRoot.'/reports');
            @rmdir($tmpRoot);
        }
    }
}
