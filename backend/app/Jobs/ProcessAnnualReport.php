<?php

namespace App\Jobs;

use App\Models\AnnualReport;
use App\Models\IngestionJob;
use App\Services\Rag\DocumentIndexer;
use App\Services\Reports\CandidateMetricExtractorService;
use App\Services\Reports\ReportIngestionService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class ProcessAnnualReport implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /**
     * Bounded exponential backoff (seconds) across transient retries.
     *
     * @var array<int, int>
     */
    public array $backoff = [15, 60, 180];

    public int $timeout = 900;

    public function __construct(
        public readonly int $annualReportId,
        public readonly int $ingestionJobId,
        public readonly bool $generateEmbeddings = true,
    ) {}

    public function handle(
        ReportIngestionService $ingestionService,
        CandidateMetricExtractorService $candidateExtractor,
        DocumentIndexer $indexer
    ): void {
        $report = AnnualReport::findOrFail($this->annualReportId);
        $job = IngestionJob::findOrFail($this->ingestionJobId);

        $job->update([
            'status' => 'running',
            'attempts' => $job->attempts + 1,
            'started_at' => $job->started_at ?? now(),
            'progress_percent' => 10,
            'error_message' => null,
        ]);

        try {
            $ingestionService->runPythonExtraction($report, $job);

            $candidatesCount = $candidateExtractor->extractCandidates($report);

            $geminiConfigured = ! empty(config('gemini.api_key'))
                && config('gemini.api_key') !== 'your_gemini_api_key_here';
            $shouldEmbed = $this->generateEmbeddings && $geminiConfigured;

            $stats = $indexer->indexReport($report, $shouldEmbed);

            $report->update([
                'extraction_status' => 'indexed',
                'indexed_at' => now(),
            ]);

            $job->update([
                'status' => 'completed',
                'progress_percent' => 100,
                'completed_at' => now(),
                'metadata_json' => array_merge($job->metadata_json ?? [], [
                    'candidate_metrics_extracted' => $candidatesCount,
                    'indexing_stats' => $stats,
                    'embeddings_generated' => $shouldEmbed,
                ]),
            ]);
        } catch (Throwable $e) {
            $ingestionService->markJobFailed($job, $e, $report);
            throw $e;
        }
    }
}
