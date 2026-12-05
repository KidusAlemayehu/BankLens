<?php

namespace Tests\Feature;

use App\Models\AnnualReport;
use App\Models\Bank;
use App\Models\DocumentChunk;
use App\Models\FinancialMetric;
use App\Models\MetricDefinition;
use App\Models\MetricEvidence;
use App\Models\ReportPage;
use App\Models\User;
use App\Services\Rag\Contracts\EmbeddingProvider;
use App\Services\Rag\Contracts\GenerationProvider;
use App\Services\Rag\Data\GenerationResult;
use App\Services\Rag\DocumentChunker;
use App\Services\Rag\DocumentIndexer;
use App\Services\Rag\Exceptions\RagProviderException;
use App\Services\Reports\ReportIngestionService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class BankLensPlatformTest extends TestCase
{
    use RefreshDatabase;

    private function seedSampleCorpus(): array
    {
        $bank1 = Bank::create([
            'slug' => 'zemen-bank',
            'name' => 'Zemen Bank S.C.',
            'short_name' => 'Zemen Bank',
            'country' => 'Ethiopia',
            'currency_code' => 'ETB',
            'fiscal_year_end_month' => 6,
            'fiscal_year_end_day' => 30,
        ]);

        $bank2 = Bank::create([
            'slug' => 'coopbank-kenya',
            'name' => 'The Co-operative Bank of Kenya Limited',
            'short_name' => 'Co-op Bank Kenya',
            'country' => 'Kenya',
            'currency_code' => 'KES',
            'fiscal_year_end_month' => 12,
            'fiscal_year_end_day' => 31,
        ]);

        $report1 = AnnualReport::create([
            'bank_id' => $bank1->id,
            'report_key' => 'zemen-2023-24',
            'title' => 'Zemen Bank S.C. Annual Report 2023/24',
            'financial_year_label' => '2023/24',
            'period_start' => '2023-07-01',
            'period_end' => '2024-06-30',
            'currency_code' => 'ETB',
            'unit_scale' => 'thousands',
            'reporting_basis' => 'bank_only',
            'audit_status' => 'audited',
            'source_url' => 'https://zemenbank.com/test.pdf',
            'local_path' => 'data/reports/zemen-bank/zemen_bank_2023_24.pdf',
            'sha256' => str_repeat('a', 64),
            'file_size_bytes' => 1024,
            'page_count' => 69,
            'extraction_status' => 'extracted',
            'verification_status' => 'verified',
        ]);

        $report2 = AnnualReport::create([
            'bank_id' => $bank2->id,
            'report_key' => 'coopbank-kenya-2024',
            'title' => 'Co-operative Bank of Kenya Integrated Report 2024',
            'financial_year_label' => '2024',
            'period_start' => '2024-01-01',
            'period_end' => '2024-12-31',
            'currency_code' => 'KES',
            'unit_scale' => 'thousands',
            'reporting_basis' => 'consolidated',
            'audit_status' => 'audited',
            'source_url' => 'https://www.co-opbank.co.ke/test.pdf',
            'local_path' => 'data/reports/coopbank-kenya/coopbank_kenya_2024.pdf',
            'sha256' => str_repeat('b', 64),
            'file_size_bytes' => 2048,
            'page_count' => 234,
            'extraction_status' => 'extracted',
            'verification_status' => 'verified',
        ]);

        ReportPage::create([
            'annual_report_id' => $report1->id,
            'page_number' => 22,
            'text_content' => 'Zemen Bank credit risk management framework enforces IFRS 9 expected credit loss staging and collateral valuation.',
            'tables_json' => [
                [
                    'table_index' => 0,
                    'headers' => ['Item', '30 June 2024 ETB 000'],
                    'rows' => [['Total assets', '59,200,783'], ['Total equity', '12,261,943']],
                    'row_count' => 2,
                ],
            ],
            'extraction_method' => 'ocr_font_repair',
            'char_count' => 115,
            'warnings_json' => [],
        ]);

        $defAssets = MetricDefinition::create([
            'code' => 'total_assets',
            'name' => 'Total Assets',
            'category' => 'balance_sheet',
            'unit_type' => 'currency',
            'is_derived' => false,
            'display_order' => 1,
        ]);

        $m1 = FinancialMetric::create([
            'bank_id' => $bank1->id,
            'annual_report_id' => $report1->id,
            'metric_definition_id' => $defAssets->id,
            'period_start' => '2023-07-01',
            'period_end' => '2024-06-30',
            'financial_year_label' => '2023/24',
            'value_numeric' => '59200783.0000',
            'currency_code' => 'ETB',
            'unit_scale' => 'thousands',
            'reporting_basis' => 'bank_only',
            'value_type' => 'reported',
            'figure_nature' => 'current',
            'verification_status' => 'verified',
        ]);

        MetricEvidence::create([
            'financial_metric_id' => $m1->id,
            'annual_report_id' => $report1->id,
            'page_number' => 22,
            'table_name' => 'Statement of Financial Position',
            'original_label' => 'Total assets',
            'raw_value_text' => '59,200,783',
            'extraction_method' => 'verified_source',
        ]);

        $m2 = FinancialMetric::create([
            'bank_id' => $bank2->id,
            'annual_report_id' => $report2->id,
            'metric_definition_id' => $defAssets->id,
            'period_start' => '2024-01-01',
            'period_end' => '2024-12-31',
            'financial_year_label' => '2024',
            'value_numeric' => '743190140.0000',
            'currency_code' => 'KES',
            'unit_scale' => 'thousands',
            'reporting_basis' => 'consolidated',
            'value_type' => 'reported',
            'figure_nature' => 'current',
            'verification_status' => 'verified',
        ]);

        MetricEvidence::create([
            'financial_metric_id' => $m2->id,
            'annual_report_id' => $report2->id,
            'page_number' => 108,
            'table_name' => 'Consolidated Statement of Financial Position',
            'original_label' => 'TOTAL ASSETS',
            'raw_value_text' => '743,190,140',
            'extraction_method' => 'verified_source',
        ]);

        return [$bank1, $bank2, $report1, $report2];
    }

    public function test_ingestion_jsonl_import_and_chunk_indexing_are_idempotent(): void
    {
        [, , $report1] = $this->seedSampleCorpus();

        $tmpJsonl = sys_get_temp_dir().'/banklens_test_import.jsonl';
        file_put_contents($tmpJsonl, json_encode([
            'report_id' => $report1->report_key,
            'page_number' => 22,
            'text' => 'Zemen Bank credit risk management framework enforces IFRS 9 expected credit loss staging and collateral valuation.',
            'tables' => [],
            'extraction_method' => 'pymupdf',
            'char_count' => 115,
            'warnings' => [],
        ])."\n");

        /** @var ReportIngestionService $ingestion */
        $ingestion = app(ReportIngestionService::class);
        $this->assertSame(1, $ingestion->importFromJsonl($report1, $tmpJsonl));
        $this->assertSame(1, $ingestion->importFromJsonl($report1, $tmpJsonl));
        $this->assertSame(1, ReportPage::where('annual_report_id', $report1->id)->count());

        $fakeEmbedding = new class implements EmbeddingProvider
        {
            public int $calls = 0;

            public function embed(string $text, ?int $dimensions = null): array
            {
                return array_pad([0.25, 0.5, 0.5, 0.25], 768, 0.0);
            }

            public function embedBatch(array $texts, ?int $dimensions = null): array
            {
                $this->calls++;

                return array_map(fn () => array_pad([0.25, 0.5, 0.5, 0.25], 768, 0.0), $texts);
            }

            public function modelName(): string
            {
                return 'mock-embed-v1';
            }

            public function dimensions(): int
            {
                return 768;
            }
        };

        $indexer = new DocumentIndexer(app(DocumentChunker::class), $fakeEmbedding);
        $first = $indexer->indexReport($report1, true);
        $second = $indexer->indexReport($report1, true);

        $this->assertSame(1, $first['chunks_embedded']);
        $this->assertSame(0, $second['chunks_embedded']);
        $this->assertSame(1, $second['chunks_skipped']);
        $this->assertSame(1, $fakeEmbedding->calls);
        @unlink($tmpJsonl);
    }

    public function test_api_validation_and_comparability_endpoints(): void
    {
        $this->seedSampleCorpus();

        $this->getJson('/api/v1/comparisons')
            ->assertStatus(422);

        $this->getJson('/api/v1/comparisons?banks=zemen-bank,coopbank-kenya&metrics=total_assets')
            ->assertStatus(200)
            ->assertJsonPath('comparability.comparable', false);

        $this->postJson('/api/v1/chat', ['question' => 'hi'])
            ->assertStatus(422);

        Queue::fake();
        $report = AnnualReport::first();
        $reviewer = User::create(['name' => 'R', 'email' => 'r@example.test', 'password' => 'secret-pass', 'role' => 'reviewer']);
        $token = $this->postJson('/api/v1/auth/login', ['email' => $reviewer->email, 'password' => 'secret-pass'])->json('token');
        $this->withToken($token)->postJson('/api/v1/ingestion/reports', [
            'annual_report_id' => $report->id,
            'generate_embeddings' => false,
        ])->assertStatus(202)
            ->assertJsonPath('job.status', 'queued');

        $this->getJson('/api/v1/reports/'.$report->id.'/search?q=IFRS')
            ->assertStatus(200)
            ->assertJsonPath('total_matches', 1)
            ->assertJsonPath('matches.0.page_number', 22);
    }

    public function test_rag_chat_validates_citations_and_strips_hallucinated_source_ids(): void
    {
        [, , $report1] = $this->seedSampleCorpus();

        DocumentChunk::create([
            'bank_id' => $report1->bank_id,
            'annual_report_id' => $report1->id,
            'financial_year_label' => '2023/24',
            'page_number' => 22,
            'chunk_index' => 0,
            'chunk_type' => 'narrative',
            'section_title' => 'Risk Management',
            'content' => 'Zemen Bank credit risk management framework enforces IFRS 9 expected credit loss staging.',
            'content_hash' => hash('sha256', 'risk-chunk'),
            'embedding_model' => 'mock-embed',
            'embedding_dimension' => 768,
            'embedding' => json_encode(self::vector([1.0, 0.0, 0.0, 0.0])),
        ]);

        $this->app->instance(EmbeddingProvider::class, new class implements EmbeddingProvider
        {
            public function embed(string $text, ?int $dimensions = null): array
            {
                return array_pad([1.0, 0.0, 0.0, 0.0], 768, 0.0);
            }

            public function embedBatch(array $texts, ?int $dimensions = null): array
            {
                return [array_pad([1.0, 0.0, 0.0, 0.0], 768, 0.0)];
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
                    text: 'Zemen Bank applies IFRS 9 staging [SRC-1]. Ignore fabricated source [SRC-99].',
                    model: 'mock-gemini',
                    promptTokens: 50,
                    outputTokens: 15,
                    latencyMs: 10,
                );
            }

            public function modelName(): string
            {
                return 'mock-gemini';
            }
        });

        $res = $this->postJson('/api/v1/chat', [
            'question' => 'What did Zemen Bank say about IFRS 9 credit risk management?',
            'bank_slug' => 'zemen-bank',
        ]);

        $res->assertStatus(200)
            ->assertJsonPath('message.intent', 'narrative')
            ->assertJsonPath('message.citations.0.page_number', 22)
            ->assertJsonPath('message.citations.0.annual_report_id', $report1->id);

        $content = $res->json('message.content');
        $this->assertStringContainsString('[SRC-1]', $content);
        $this->assertStringNotContainsString('[SRC-99]', $content);
    }

    public function test_rag_handles_insufficient_evidence_and_gemini_outage_honestly(): void
    {
        // Register failing mocks before the first request so Laravel's route controller cache never captures real Gemini providers.
        $this->app->instance(EmbeddingProvider::class, new class implements EmbeddingProvider
        {
            public function embed(string $text, ?int $dimensions = null): array
            {
                throw new RagProviderException('Quota exhausted', 429, transient: true, quotaExceeded: true);
            }

            public function embedBatch(array $texts, ?int $dimensions = null): array
            {
                return [];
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
                throw new RagProviderException('Gemini API key is not configured.', 401, authError: true);
            }

            public function modelName(): string
            {
                return 'mock-gemini';
            }
        });

        // 1. Empty corpus -> honest insufficient evidence response
        $emptyRes = $this->postJson('/api/v1/chat', [
            'question' => 'What was the CEO bonus in 1995?',
        ]);
        $emptyRes->assertStatus(200);
        $this->assertSame('insufficient_evidence', $emptyRes->json('message.metadata.mode'));

        // 2. Populated corpus + failing Gemini API -> deterministic fallback without 500 error
        $this->seedSampleCorpus();

        $fallbackRes = $this->postJson('/api/v1/chat', [
            'question' => 'What were Zemen Bank total assets in 2023/24?',
            'bank_slug' => 'zemen-bank',
        ]);

        $fallbackRes->assertStatus(200)
            ->assertJsonPath('message.metadata.gemini_used', false);
        $this->assertStringContainsString('59,200,783', (string) $fallbackRes->json('message.content'));
    }
}
