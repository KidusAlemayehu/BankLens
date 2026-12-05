<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\IngestReportRequest;
use App\Jobs\ProcessAnnualReport;
use App\Models\AnnualReport;
use App\Models\IngestionJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class IngestionController extends Controller
{
    public function store(IngestReportRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $report = AnnualReport::findOrFail((int) $validated['annual_report_id']);
        Gate::authorize('ingest', $report);
        $generateEmbeddings = (bool) ($validated['generate_embeddings'] ?? true);

        $job = IngestionJob::create([
            'annual_report_id' => $report->id,
            'job_type' => 'full_pipeline',
            'status' => 'queued',
            'attempts' => 0,
            'progress_percent' => 0,
            'metadata_json' => [
                'generate_embeddings' => $generateEmbeddings,
            ],
        ]);

        ProcessAnnualReport::dispatch($report->id, $job->id, $generateEmbeddings);

        return response()->json([
            'job' => $job,
        ], 202);
    }

    public function show(IngestionJob $job): JsonResponse
    {
        Gate::authorize('viewInternals', $job->annualReport);

        return response()->json([
            'job' => $job->withoutRelations(),
        ]);
    }
}
