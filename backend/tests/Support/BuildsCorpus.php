<?php

namespace Tests\Support;

use App\Models\AnnualReport;
use App\Models\Bank;
use App\Models\DocumentChunk;
use App\Models\FinancialMetric;
use App\Models\MetricDefinition;
use App\Models\User;
use App\Services\Rag\Contracts\EmbeddingProvider;
use App\Services\Rag\Contracts\GenerationProvider;
use App\Services\Rag\Data\GenerationResult;
use App\Services\Rag\Exceptions\RagProviderException;
use Illuminate\Support\Facades\Route;

/**
 * Small builders for banks, reports, chunks and figures, plus fake AI providers.
 */
trait BuildsCorpus
{
    /** @var array<int, string> Prompts sent to the fake model, newest last. */
    protected array $prompts = [];

    protected function makeBank(string $slug = 'zemen-bank', string $name = 'Zemen Bank S.C.', ?string $short = null): Bank
    {
        return Bank::create([
            'slug' => $slug, 'name' => $name, 'short_name' => $short ?? $name, 'country' => 'Ethiopia',
            'currency_code' => 'ETB', 'fiscal_year_end_month' => 6, 'fiscal_year_end_day' => 30,
        ]);
    }

    /**
     * An indexed upload that no reviewer has accepted yet: private unless overridden.
     *
     * @param  array<string, mixed>  $overrides
     */
    protected function makeReport(Bank $bank, string $key = 'private', array $overrides = []): AnnualReport
    {
        return AnnualReport::create($overrides + [
            'bank_id' => $bank->id, 'report_key' => $key, 'source_type' => AnnualReport::SOURCE_USER_UPLOADED,
            'title' => "Title {$key}", 'financial_year_label' => '2023', 'currency_code' => 'ETB',
            'unit_scale' => 'unknown', 'reporting_basis' => 'bank_only', 'audit_status' => 'pending_review',
            'original_filename' => "{$key}-original.pdf", 'stored_filename' => "{$key}-stored.pdf",
            'storage_disk' => 'reports_private', 'sha256' => hash('sha256', $key),
            'extraction_status' => 'indexed', 'indexed_at' => now(), 'verification_status' => 'pending_review',
        ]);
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    protected function makePublishedReport(Bank $bank, string $key, array $overrides = []): AnnualReport
    {
        return $this->makeReport($bank, $key, $overrides + ['verification_status' => 'verified', 'published_at' => now()]);
    }

    protected function makeChunk(AnnualReport $report, int $page, string $content, bool $embedded = false): DocumentChunk
    {
        return DocumentChunk::create([
            'bank_id' => $report->bank_id, 'annual_report_id' => $report->id,
            'financial_year_label' => $report->financial_year_label, 'page_number' => $page, 'chunk_index' => 0,
            'chunk_type' => 'narrative', 'content' => $content, 'content_hash' => hash('sha256', $page.$content),
            ...($embedded ? [
                'embedding' => json_encode(self::vector([1.0])), 'embedding_model' => 'fake', 'embedding_dimension' => 768,
            ] : []),
        ]);
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    protected function makeMetric(AnnualReport $report, string $code, string $value, string $status = 'verified', array $overrides = []): FinancialMetric
    {
        $definition = $this->defineMetric($code);

        return FinancialMetric::create($overrides + [
            'bank_id' => $report->bank_id, 'annual_report_id' => $report->id, 'metric_definition_id' => $definition->id,
            'financial_year_label' => $report->financial_year_label, 'value_numeric' => $value, 'currency_code' => 'ETB',
            'unit_scale' => 'thousands', 'reporting_basis' => 'bank_only', 'value_type' => 'reported',
            'figure_nature' => 'current', 'verification_status' => $status,
        ]);
    }

    protected function defineMetric(string $code): MetricDefinition
    {
        return MetricDefinition::firstOrCreate(['code' => $code], [
            'name' => ucwords(str_replace('_', ' ', $code)), 'category' => 'balance_sheet', 'unit_type' => 'currency',
            'is_derived' => false, 'display_order' => 1,
        ]);
    }

    protected function makeUser(string $role, string $name = ''): User
    {
        return User::create(['name' => $role, 'email' => "{$role}{$name}@example.test", 'password' => 'secret-pass', 'role' => $role]);
    }

    protected function actingAsApi(User $user): static
    {
        $token = $this->postJson('/api/v1/auth/login', ['email' => $user->email, 'password' => 'secret-pass'])->assertOk()->json('token');

        return $this->withToken((string) $token);
    }

    protected function asGuest(): static
    {
        return $this->flushHeaders();
    }

    protected function fakeAi(string $answer = 'Answer.', bool $embeddingsFail = false): void
    {
        // Routes keep their controller, and so its old fakes, between requests in one test.
        foreach (Route::getRoutes()->getRoutes() as $route) {
            $route->flushController();
        }

        $vector = self::vector([1.0]);
        $this->app->instance(EmbeddingProvider::class, new class($vector, $embeddingsFail) implements EmbeddingProvider
        {
            /** @param array<int, float> $vector */
            public function __construct(private array $vector, private bool $fails) {}

            public function embed(string $text, ?int $dimensions = null): array
            {
                if ($this->fails) {
                    throw new RagProviderException('Embeddings unavailable.');
                }

                return $this->vector;
            }

            public function embedBatch(array $texts, ?int $dimensions = null): array
            {
                return array_map(fn (): array => $this->vector, $texts);
            }

            public function modelName(): string
            {
                return 'fake';
            }

            public function dimensions(): int
            {
                return count($this->vector);
            }
        });

        $record = function (string $prompt): void {
            $this->prompts[] = $prompt;
        };
        $this->app->instance(GenerationProvider::class, new class($answer, $record) implements GenerationProvider
        {
            public function __construct(private string $answer, private \Closure $record) {}

            public function generate(string $systemPrompt, string $userPrompt, array $options = []): GenerationResult
            {
                ($this->record)($userPrompt);

                return new GenerationResult(text: $this->answer, model: 'fake', promptTokens: 1, outputTokens: 1, latencyMs: 1);
            }

            public function modelName(): string
            {
                return 'fake';
            }
        });
    }
}
