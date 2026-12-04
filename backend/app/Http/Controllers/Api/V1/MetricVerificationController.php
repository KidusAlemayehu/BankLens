<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\VerifyMetricRequest;
use App\Http\Resources\AnnualReportResource;
use App\Models\AnnualReport;
use App\Models\FinancialMetric;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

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

        $model->update($validated);

        return new AnnualReportResource($model->fresh(['bank', 'uploader']));
    }

    private function recalculateReportVerificationStatus(AnnualReport $report): void
    {
        $statuses = $report->financialMetrics()->pluck('verification_status');
        if ($statuses->isEmpty()) {
            return;
        }

        if ($statuses->every(fn (string $s) => $s === 'rejected')) {
            $report->update(['verification_status' => 'rejected']);

            return;
        }

        if ($statuses->contains('needs_clarification')) {
            $report->update(['verification_status' => 'needs_clarification']);

            return;
        }

        if ($statuses->contains('pending_review')) {
            $report->update(['verification_status' => 'pending_review']);

            return;
        }

        if ($statuses->contains('verified')) {
            $report->update(['verification_status' => 'verified']);
        }
    }
}
