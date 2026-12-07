<?php

namespace App\Services\Rag;

use App\Models\ChatConversation;
use App\Models\ChatMessage;
use App\Models\FinancialMetric;
use App\Models\User;
use App\Services\Financial\FinancialDataService;
use App\Services\Rag\Contracts\GenerationProvider;
use App\Services\Rag\Exceptions\RagProviderException;

class RagService
{
    private const MAX_FACTS = 40;

    public function __construct(
        private readonly QuestionClassifier $classifier,
        private readonly FinancialDataService $financialDataService,
        private readonly RetrievalService $retrievalService,
        private readonly PromptBuilder $promptBuilder,
        private readonly CitationValidator $citationValidator,
        private readonly GenerationProvider $generationProvider,
    ) {}

    /**
     * Process a user question through the BankLens hybrid RAG pipeline and persist conversation history.
     *
     * @param  array{conversation?: ChatConversation|null, token_hash?: string|null, bank_slug?: string|null, financial_year_label?: string|null}  $options
     * @param  User|null  $viewer  Decides which reports may be used as evidence.
     * @return array<string, mixed>
     */
    public function answerQuestion(string $question, array $options = [], ?User $viewer = null): array
    {
        $conversation = $options['conversation'] ?? ChatConversation::create([
            'token_hash' => $options['token_hash'] ?? null,
            'title' => mb_substr(trim($question), 0, 80),
            'bank_filter' => $options['bank_slug'] ?? null,
            'year_filter' => $options['financial_year_label'] ?? null,
        ]);

        ChatMessage::create([
            'chat_conversation_id' => $conversation->id,
            'role' => 'user',
            'content' => $question,
        ]);

        $classification = $this->classifier->classify($question);
        $intent = $classification['intent'];

        $filters = [
            'bank_slug' => $options['bank_slug'] ?? $this->detectBankSlug($question),
            'financial_year_label' => $options['financial_year_label'] ?? $this->detectYearLabel($question),
        ];

        $structuredFacts = [];
        $factsOmitted = 0;
        $calculations = [];
        $evidenceMap = [];
        $srcCounter = 1;

        if ($classification['has_numerical'] || $intent === 'mixed') {
            $overview = $this->financialDataService->buildOverview(
                $filters['bank_slug'],
                $filters['financial_year_label']
            );
            $structuredFacts = $this->summarizeStructuredFacts($question, $filters, $evidenceMap, $srcCounter, $factsOmitted);
            $calculations = $this->extractCalculationsSummary($overview);
        }

        if ($classification['has_narrative'] || $intent === 'mixed' || $structuredFacts === []) {
            $topK = (int) config('banklens.rag.top_k', 6);
            $chunks = $this->retrievalService->retrieve($question, [...$filters, 'viewer' => $viewer], $topK);
            foreach ($chunks as $chunk) {
                $sourceId = 'SRC-'.$srcCounter++;
                $evidenceMap[$sourceId] = [
                    'source_id' => $sourceId,
                    'kind' => 'report_chunk',
                    'annual_report_id' => (int) $chunk['annual_report_id'],
                    'report_key' => $chunk['report_key'],
                    'report_title' => $chunk['report_title'],
                    'bank_slug' => $chunk['bank_slug'],
                    'bank_name' => $chunk['bank_name'],
                    'financial_year_label' => $chunk['financial_year_label'],
                    'page_number' => (int) $chunk['page_number'],
                    'section_title' => $chunk['section_title'] ?? null,
                    'chunk_type' => $chunk['chunk_type'] ?? 'narrative',
                    'excerpt' => mb_substr((string) $chunk['content'], 0, 1100),
                    'similarity_score' => $chunk['similarity_score'] ?? null,
                ];
            }
        }

        if ($structuredFacts === [] && $evidenceMap === []) {
            $fallbackAnswer = 'I could not find sufficient verified financial facts or report excerpts in the indexed BankLens corpus to answer that question reliably. Please refine the bank, financial year, or metric, or verify that the relevant annual reports have been indexed.';

            $assistantMessage = ChatMessage::create([
                'chat_conversation_id' => $conversation->id,
                'role' => 'assistant',
                'content' => $fallbackAnswer,
                'intent' => $intent,
                'citations_json' => [],
                'calculations_json' => [],
                'metadata_json' => [
                    'mode' => 'insufficient_evidence',
                    'gemini_used' => false,
                ],
            ]);

            return $this->formatResponse($conversation, $assistantMessage, []);
        }

        $answerText = '';
        $citations = [];
        $geminiUsed = false;
        $providerNotice = null;
        $modelUsed = null;
        $latencyMs = null;

        try {
            $systemPrompt = $this->promptBuilder->buildSystemPrompt();
            $userPrompt = $this->promptBuilder->buildUserPrompt(
                $question,
                $intent,
                $structuredFacts,
                $calculations,
                $evidenceMap,
                $factsOmitted
            );

            $generation = $this->generationProvider->generate($systemPrompt, $userPrompt);
            $geminiUsed = true;
            $modelUsed = $generation->model;
            $latencyMs = $generation->latencyMs;

            $validated = $this->citationValidator->validate($generation->text, $evidenceMap);
            $answerText = $this->citationValidator->sanitizeAnswer($generation->text, $validated['rejected_ids']);
            $citations = $validated['citations'];

            // If model omitted [SRC-N] tags despite grounded evidence, attach validated top sources rather than hiding provenance.
            if ($citations === [] && $evidenceMap !== []) {
                $citations = array_values(array_slice($evidenceMap, 0, 3));
            }
        } catch (RagProviderException $e) {
            $providerNotice = $e->getMessage();
            $answerText = $this->buildDeterministicFallbackAnswer(
                $structuredFacts,
                $calculations,
                $evidenceMap,
                $providerNotice
            );
            $citations = array_values(array_slice($evidenceMap, 0, 4));
        }

        $assistantMessage = ChatMessage::create([
            'chat_conversation_id' => $conversation->id,
            'role' => 'assistant',
            'content' => $answerText,
            'intent' => $intent,
            'citations_json' => $citations,
            'calculations_json' => $calculations,
            'metadata_json' => [
                'gemini_used' => $geminiUsed,
                'model' => $modelUsed,
                'latency_ms' => $latencyMs,
                'provider_notice' => $providerNotice,
                'filters_applied' => $filters,
            ],
        ]);

        return $this->formatResponse($conversation, $assistantMessage, $citations);
    }

    /**
     * @param  array<string, mixed>  $filters
     * @param  array<string, array<string, mixed>>  $evidenceMap
     * @return array<int, array<string, mixed>>
     */
    private function summarizeStructuredFacts(string $question, array $filters, array &$evidenceMap, int &$srcCounter, int &$omitted): array
    {
        $metrics = $this->financialDataService->queryMetrics([
            'bank_slugs' => ! empty($filters['bank_slug']) ? [$filters['bank_slug']] : [],
            'years' => ! empty($filters['financial_year_label']) ? [$filters['financial_year_label']] : [],
            'metric_codes' => $this->classifier->metricCodes($question),
        ])->sortByDesc('period_end');
        $omitted = max(0, $metrics->count() - self::MAX_FACTS);

        return $metrics->take(self::MAX_FACTS)->map(function (FinancialMetric $m) use (&$evidenceMap, &$srcCounter): array {
            $firstEvidence = $m->evidence->first();
            $sourceId = null;

            if ($firstEvidence !== null) {
                $sourceId = 'SRC-'.$srcCounter++;
                $evidenceMap[$sourceId] = [
                    'source_id' => $sourceId,
                    'kind' => 'metric_evidence',
                    'annual_report_id' => $m->annual_report_id,
                    'report_key' => $m->annualReport->report_key,
                    'report_title' => $m->annualReport->title,
                    'bank_slug' => $m->bank->slug,
                    'bank_name' => $m->bank->name,
                    'financial_year_label' => $m->financial_year_label,
                    'page_number' => $firstEvidence->page_number,
                    'section_title' => $firstEvidence->table_name,
                    'chunk_type' => 'financial_statement',
                    'excerpt' => sprintf(
                        '%s: %s (%s %s, %s)',
                        $firstEvidence->original_label,
                        $firstEvidence->raw_value_text,
                        $m->currency_code,
                        $m->unit_scale,
                        $m->reporting_basis
                    ),
                ];
            }

            return [
                'source_id' => $sourceId,
                'bank' => $m->bank->name,
                'financial_year_label' => $m->financial_year_label,
                'metric_code' => $m->metricDefinition->code,
                'metric_name' => $m->metricDefinition->name,
                'value_numeric' => (float) $m->value_numeric,
                'currency_code' => $m->currency_code,
                'unit_scale' => $m->unit_scale,
                'reporting_basis' => $m->reporting_basis,
                'value_type' => $m->value_type,
                'verification_status' => $m->verification_status,
            ];
        })->values()->all();
    }

    /**
     * @param  array<string, mixed>  $overview
     * @return array<int, array<string, mixed>>
     */
    private function extractCalculationsSummary(array $overview): array
    {
        $summary = [];
        foreach ($overview['series_by_bank'] ?? [] as $bankSeries) {
            foreach ($bankSeries['periods'] ?? [] as $period) {
                $summary[] = [
                    'bank' => $bankSeries['bank']['name'],
                    'financial_year_label' => $period['financial_year_label'],
                    'currency_code' => $period['currency_code'],
                    'reporting_basis' => $period['reporting_basis'],
                    'derived_calculations' => $period['derived_calculations'],
                ];
            }
        }

        return $summary;
    }

    /**
     * @param  array<int, array<string, mixed>>  $structuredFacts
     * @param  array<int, array<string, mixed>>  $calculations
     * @param  array<string, array<string, mixed>>  $evidenceMap
     */
    private function buildDeterministicFallbackAnswer(
        array $structuredFacts,
        array $calculations,
        array $evidenceMap,
        string $notice
    ): string {
        $lines = [
            "Gemini generation is currently unavailable ({$notice}). Below is the deterministic summary from verified BankLens records and retrieved report pages:",
            '',
        ];

        if ($structuredFacts !== []) {
            $lines[] = '**Verified Financial Figures:**';
            foreach (array_slice($structuredFacts, 0, 12) as $fact) {
                $tag = $fact['source_id'] ? " [{$fact['source_id']}]" : '';
                $lines[] = sprintf(
                    '- %s (%s) — %s: %s %s (%s, %s)%s',
                    $fact['bank'],
                    $fact['financial_year_label'],
                    $fact['metric_name'],
                    number_format((float) $fact['value_numeric'], 2),
                    $fact['currency_code'],
                    $fact['unit_scale'],
                    $fact['reporting_basis'],
                    $tag
                );
            }
            $lines[] = '';
        }

        $narrativeSources = array_filter($evidenceMap, fn (array $e) => ($e['kind'] ?? '') === 'report_chunk');
        if ($narrativeSources !== []) {
            $lines[] = '**Matching Report Excerpts:**';
            foreach (array_slice($narrativeSources, 0, 3) as $src) {
                $lines[] = sprintf(
                    '- [%s] %s (%s, p. %d): %s',
                    $src['source_id'],
                    $src['report_title'],
                    $src['financial_year_label'],
                    $src['page_number'],
                    mb_substr($src['excerpt'], 0, 260).'...'
                );
            }
        }

        return implode("\n", $lines);
    }

    private function detectBankSlug(string $question): ?string
    {
        $lower = mb_strtolower($question);
        if (str_contains($lower, 'zemen')) {
            return 'zemen-bank';
        }
        if (str_contains($lower, 'oromia') || str_contains($lower, 'coopbank oromia')) {
            return 'coopbank-oromia';
        }
        if (str_contains($lower, 'kenya') || str_contains($lower, 'co-op bank kenya') || str_contains($lower, 'coopbank kenya')) {
            return 'coopbank-kenya';
        }

        return null;
    }

    private function detectYearLabel(string $question): ?string
    {
        if (preg_match('/\b(2021\/22|2022\/23|2023\/24)\b/', $question, $m)) {
            return $m[1];
        }
        if (preg_match('/\b(2022|2023|2024)\b/', $question, $m)) {
            return $m[1];
        }

        return null;
    }

    /**
     * @param  array<int, array<string, mixed>>  $citations
     * @return array<string, mixed>
     */
    private function formatResponse(ChatConversation $conversation, ChatMessage $assistantMessage, array $citations): array
    {
        return [
            'conversation_id' => $conversation->id,
            'message' => [
                'id' => $assistantMessage->id,
                'role' => $assistantMessage->role,
                'content' => $assistantMessage->content,
                'intent' => $assistantMessage->intent,
                'citations' => $citations,
                'calculations' => $assistantMessage->calculations_json ?? [],
                'metadata' => $assistantMessage->metadata_json ?? [],
                'created_at' => $assistantMessage->created_at?->toIso8601String(),
            ],
        ];
    }
}
