<?php

namespace App\Jobs;

use App\Models\AnnualReport;
use App\Models\IngestionJob;
use App\Services\Rag\DocumentIndexer;
use App\Services\Reports\ReportIngestionService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class ProcessAnnualReport implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 900;

    public function __construct(
        public readonly int $annualReportId,
        public readonly int $ingestionJobId,
        public readonly bool $generateEmbeddings = true,
    ) {}

    public function handle(ReportIngestionService $ingestionService, DocumentIndexer $indexer): void
    {
        $report = AnnualReport::findOrFail($this->annualReportId);
        $job = IngestionJob::findOrFail($this->ingestionJobId);

        $job->update([
            'status' => 'running',
            'attempts' => $job->attempts + 1,
            'started_at' => $job->started_at ?? now(),
            'progress_percent' => 10,
        ]);

        try {
            $ingestionService->runPythonExtraction($report, $job);
            $stats = $indexer->indexReport($report, $this->generateEmbeddings);

            $job->update([
                'status' => 'completed',
                'progress_percent' => 100,
                'completed_at' => now(),
                'metadata_json' => array_merge($job->metadata_json ?? [], [
                    'indexing_stats' => $stats,
                ]),
            ]);
        } catch (Throwable $e) {
            $ingestionService->markJobFailed($job, $e);
            throw $e;
        }
    }
}
