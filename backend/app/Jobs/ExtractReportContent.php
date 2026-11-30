<?php

namespace App\Jobs;

use App\Models\AnnualReport;
use App\Models\IngestionJob;
use App\Services\Reports\ReportIngestionService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

class ExtractReportContent implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $timeout = 360;

    public function __construct(
        public readonly int $annualReportId,
        public readonly ?int $ingestionJobId = null,
    ) {}

    public function handle(ReportIngestionService $ingestionService): void
    {
        $report = AnnualReport::findOrFail($this->annualReportId);
        $job = $this->ingestionJobId ? IngestionJob::find($this->ingestionJobId) : null;

        if ($job !== null) {
            $job->update([
                'status' => 'running',
                'attempts' => $job->attempts + 1,
                'started_at' => $job->started_at ?? now(),
                'progress_percent' => 15,
            ]);
        }

        try {
            $ingestionService->runPythonExtraction($report, $job);
        } catch (Throwable $e) {
            if ($job !== null) {
                $ingestionService->markJobFailed($job, $e);
            }
            throw $e;
        }
    }
}
