<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\VerifyMetricRequest;
use App\Http\Resources\AnnualReportResource;
use App\Models\AnnualReport;
use App\Models\FinancialMetric;
use App\Services\Reports\ExtractionReviewAgentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class MetricVerificationController extends Controller
{
    public function verifyMetric(VerifyMetricRequest $request, FinancialMetric $metric): JsonResponse
    {
        Gate::authorize('verify', $metric);

        $validated = $request->validated();
        $status = $validated['verification_status'];

        $update = [
            'verification_status' => $status,
            'verified_at' => $status === 'verified' ? now() : null,
        ];

        foreach (['value_numeric', 'currency_code', 'unit_scale', 'reporting_basis', 'notes'] as $field) {
            if (array_key_exists($field, $validated)) {
                $update[$field] = $field === 'value_numeric'
                    ? number_format((float) $validated[$field], 4, '.', '')
                    : ($field === 'currency_code' && $validated[$field] !== null
                        ? strtoupper((string) $validated[$field])
                        : $validated[$field]);
            }
        }

        if ($status === 'verified' && ($update['unit_scale'] ?? $metric->unit_scale) === 'unknown') {
            throw ValidationException::withMessages(['unit_scale' => 'Set the unit scale before verifying this figure.']);
        }

        $metric->update($update);
        $this->recalculateReportVerificationStatus($metric->annualReport);

        return response()->json([
            'metric' => $metric->fresh(['metricDefinition', 'evidence']),
            'report_verification_status' => $metric->annualReport->fresh()->verification_status,
        ]);
    }

    public function verifyReport(Request $request, string $report): AnnualReportResource
    {
        $model = AnnualReport::where('report_key', $report)
            ->when(ctype_digit($report), fn ($q) => $q->orWhere('id', (int) $report))
            ->firstOrFail();

        if (! $request->user()?->canVerifyMetrics()) {
            abort(403, 'Only authorized reviewers can verify or reject annual reports.');
        }

        $validated = $request->validate([
            'verification_status' => ['required', Rule::in(['verified', 'rejected', 'needs_clarification', 'pending_review'])],
            'audit_status' => ['sometimes', Rule::in(['audited', 'unaudited', 'pending_review'])],
        ]);

        $this->applyReportStatus($model, $validated);

        return new AnnualReportResource($model->fresh(['bank', 'uploader']));
    }

    public function proposeWithAgent(Request $request, string $report, ExtractionReviewAgentService $agent): JsonResponse
    {
        $model = AnnualReport::with('bank')
            ->where('report_key', $report)
            ->when(ctype_digit($report), fn ($q) => $q->orWhere('id', (int) $report))
            ->firstOrFail();

        if (! $request->user()?->canVerifyMetrics()) {
            abort(403, 'Only authorized reviewers can run the extraction review agent.');
        }

        $result = $agent->proposeForReport(
            $model,
            null,
            (bool) $request->boolean('fake', false),
            true
        );

        return response()->json([
            'proposals_count' => count($result['proposals']),
            'tokens_used' => $result['tokens_used'],
            'elapsed_ms' => $result['elapsed_ms'],
        ]);
    }

    private function recalculateReportVerificationStatus(AnnualReport $report): void
    {
        $statuses = $report->financialMetrics()->pluck('verification_status');
        if ($statuses->isEmpty()) {
            return;
        }

        $status = match (true) {
            $statuses->every(fn (string $s) => $s === 'rejected') => 'rejected',
            $statuses->contains('needs_clarification') => 'needs_clarification',
            $statuses->contains('pending_review') => 'pending_review',
            default => 'verified',
        };

        $this->applyReportStatus($report, ['verification_status' => $status]);
    }

    /**
     * Leaving "verified" also withdraws publication, so verifying again later cannot silently republish.
     *
     * @param  array<string, mixed>  $attributes
     */
    private function applyReportStatus(AnnualReport $report, array $attributes): void
    {
        if ($attributes['verification_status'] !== 'verified') {
            $attributes += ['published_at' => null, 'published_by' => null];
        }

        $report->update($attributes);
    }
}
