<?php

namespace App\Jobs;

use App\Models\AnnualReport;
use App\Models\IngestionJob;
use App\Services\Rag\DocumentIndexer;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class EmbedDocumentChunks implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 600;

    public function __construct(
        public readonly int $annualReportId,
        public readonly ?int $ingestionJobId = null,
        public readonly bool $generateEmbeddings = true,
    ) {}

    public function handle(DocumentIndexer $indexer): void
    {
        $report = AnnualReport::findOrFail($this->annualReportId);
        $job = $this->ingestionJobId ? IngestionJob::find($this->ingestionJobId) : null;

        try {
            $stats = $indexer->indexReport($report, $this->generateEmbeddings);

            if ($job !== null) {
                $job->update([
                    'status' => 'completed',
                    'progress_percent' => 100,
                    'completed_at' => now(),
                    'metadata_json' => array_merge($job->metadata_json ?? [], [
                        'indexing_stats' => $stats,
                    ]),
                ]);
            }
        } catch (Throwable $e) {
            if ($job !== null) {
                $job->update([
                    'status' => 'failed',
                    'error_message' => mb_substr($e->getMessage(), 0, 2000),
                    'completed_at' => now(),
                ]);
            }
            throw $e;
        }
    }
}
