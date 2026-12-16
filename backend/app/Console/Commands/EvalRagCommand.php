<?php

namespace App\Console\Commands;

use App\Services\Rag\Contracts\EmbeddingProvider;
use App\Services\Rag\Contracts\GenerationProvider;
use App\Services\Rag\RagService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Str;

class EvalRagCommand extends Command
{
    protected $signature = 'banklens:eval-rag {--dataset= : Path to rag_questions.json} {--fake : Use deterministic fake providers instead of live Gemini}';

    protected $description = 'Run the RAG evaluation question set and output raw answers, citations, and metadata as JSON';

    public function handle(): int
    {
        $datasetPath = (string) ($this->option('dataset') ?: base_path('../evaluation/rag_questions.json'));
        if (! is_file($datasetPath)) {
            $this->error("Dataset not found: {$datasetPath}");

            return self::FAILURE;
        }

        $questions = json_decode((string) file_get_contents($datasetPath), true);
        if (! is_array($questions)) {
            $this->error('Invalid JSON dataset.');

            return self::FAILURE;
        }

        if ((bool) $this->option('fake')) {
            App::instance(EmbeddingProvider::class, new class implements EmbeddingProvider
            {
                public function isConfigured(): bool
                {
                    return false;
                }

                public function dimensions(): int
                {
                    return 768;
                }

                public function model(): string
                {
                    return 'fake-eval';
                }

                public function embedText(string $text): array
                {
                    return array_fill(0, 768, 0.0);
                }

                public function embedBatch(array $texts): array
                {
                    return array_map(fn () => array_fill(0, 768, 0.0), $texts);
                }
            });

            App::instance(GenerationProvider::class, new class implements GenerationProvider
            {
                public function isConfigured(): bool
                {
                    return true;
                }

                public function model(): string
                {
                    return 'fake-eval';
                }

                public function generateAnswer(string $prompt, array $options = []): array
                {
                    if (preg_match('/\[(SRC-\d+)\]/', $prompt, $m)) {
                        return [
                            'text' => "Based on the retrieved BankLens evidence [{$m[1]}].",
                            'usage' => ['prompt_tokens' => 10, 'output_tokens' => 10],
                            'latency_ms' => 1,
                        ];
                    }

                    return [
                        'text' => 'I could not find sufficient evidence in the supplied BankLens records to answer this.',
                        'usage' => ['prompt_tokens' => 10, 'output_tokens' => 10],
                        'latency_ms' => 1,
                    ];
                }
            });
        }

        /** @var RagService $rag */
        $rag = App::make(RagService::class);
        $results = [];

        foreach ($questions as $index => $q) {
            if ($index > 0 && ! (bool) $this->option('fake')) {
                usleep(1_000_000);
            }
            $started = microtime(true);
            $response = $rag->answerQuestion($q['question'], [
                'token_hash' => hash('sha256', 'eval-'.Str::uuid()),
                'bank_slug' => $q['bank_filter'] ?? null,
                'financial_year_label' => $q['year_filter'] ?? null,
            ]);
            $elapsedMs = (int) round((microtime(true) - $started) * 1000);
            $msg = $response['message'];

            $results[] = [
                'id' => $q['id'],
                'category' => $q['category'],
                'question' => $q['question'],
                'answer' => $msg['content'],
                'intent' => $msg['intent'],
                'citations' => array_map(fn (array $c) => [
                    'source_id' => $c['source_id'] ?? null,
                    'kind' => $c['kind'] ?? null,
                    'report_key' => $c['report_key'] ?? null,
                    'page_number' => $c['page_number'] ?? null,
                    'excerpt' => mb_substr((string) ($c['excerpt'] ?? ''), 0, 200),
                ], $msg['citations'] ?? []),
                'metadata' => $msg['metadata'] ?? [],
                'latency_ms' => $elapsedMs,
            ];
        }

        $this->line(json_encode(['results' => $results], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

        return self::SUCCESS;
    }
}
