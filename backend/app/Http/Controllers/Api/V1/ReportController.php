<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateReportMetadataRequest;
use App\Http\Resources\AnnualReportResource;
use App\Models\AnnualReport;
use App\Models\ReportPage;
use App\Services\Reports\ReportIngestionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ReportController extends Controller
{
    public function __construct(
        private readonly ReportIngestionService $ingestionService,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user('api');

        $query = AnnualReport::query()
            ->with(['bank', 'uploader'])
            ->withCount(['pages', 'documentChunks', 'financialMetrics'])
            ->orderByDesc('created_at')
            ->orderBy('bank_id');

        $query->visibleTo($user);

        if ($request->filled('bank')) {
            $slug = (string) $request->query('bank');
            $query->whereHas('bank', fn ($q) => $q->where('slug', $slug));
        }

        if ($request->filled('year')) {
            $query->where('financial_year_label', (string) $request->query('year'));
        }

        if ($request->filled('source_type')) {
            $query->where('source_type', (string) $request->query('source_type'));
        }

        if ($request->filled('extraction_status')) {
            $query->where('extraction_status', (string) $request->query('extraction_status'));
        }

        if ($request->filled('verification_status')) {
            $query->where('verification_status', (string) $request->query('verification_status'));
        }

        return AnnualReportResource::collection($query->paginate(20));
    }

    public function show(Request $request, string $report): AnnualReportResource
    {
        $model = $this->findReport($report);
        Gate::forUser($request->user('api'))->authorize('view', $model);

        $model->load(['bank', 'uploader'])->loadCount(['pages', 'documentChunks', 'financialMetrics']);

        return new AnnualReportResource($model);
    }

    public function page(Request $request, string $report, int $page): JsonResponse
    {
        $model = $this->findReport($report);
        Gate::forUser($request->user('api'))->authorize('view', $model);

        $reportPage = ReportPage::where('annual_report_id', $model->id)
            ->where('page_number', $page)
            ->firstOrFail();

        return response()->json([
            'report' => new AnnualReportResource($model->load(['bank', 'uploader'])),
            'page_number' => $reportPage->page_number,
            'text_content' => $reportPage->text_content,
            'tables' => $reportPage->tables_json ?? [],
            'extraction_method' => $reportPage->extraction_method,
            'char_count' => $reportPage->char_count,
            'warnings' => $reportPage->warnings_json ?? [],
        ]);
    }

    public function pdf(Request $request, string $report): BinaryFileResponse
    {
        $model = $this->findReport($report);
        Gate::forUser($request->user('api'))->authorize('view', $model);

        $safePath = $this->ingestionService->resolveSafeReportPdfPath($model);
        $disposition = $request->boolean('download') ? 'attachment' : 'inline';
        $downloadName = $model->original_filename ?: basename($safePath);

        return response()->file($safePath, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => $disposition.'; filename="'.addslashes($downloadName).'"',
        ]);
    }

    public function search(Request $request, string $report): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['required', 'string', 'min:2', 'max:120'],
        ]);

        $model = $this->findReport($report);
        Gate::forUser($request->user('api'))->authorize('view', $model);

        $term = mb_strtolower(trim($validated['q']));

        $pages = ReportPage::where('annual_report_id', $model->id)
            ->whereRaw('LOWER(text_content) LIKE ?', ['%'.$term.'%'])
            ->orderBy('page_number')
            ->limit(25)
            ->get(['page_number', 'text_content']);

        $matches = $pages->map(function (ReportPage $page) use ($term): array {
            $text = (string) $page->text_content;
            $pos = mb_stripos($text, $term);
            $start = $pos === false ? 0 : max(0, $pos - 60);
            $snippet = mb_substr($text, $start, 180);

            return [
                'page_number' => $page->page_number,
                'snippet' => trim(preg_replace('/\s+/', ' ', $snippet) ?? $snippet),
            ];
        })->values()->all();

        return response()->json([
            'query' => $validated['q'],
            'total_matches' => count($matches),
            'matches' => $matches,
        ]);
    }

    public function metrics(Request $request, string $report): JsonResponse
    {
        $model = $this->findReport($report);
        Gate::forUser($request->user('api'))->authorize('view', $model);

        // A published report may still hold candidates that a reviewer has not accepted.
        $seesInternals = Gate::forUser($request->user('api'))->allows('viewInternals', $model);

        $metrics = $model->financialMetrics()
            ->when(! $seesInternals, fn ($q) => $q->where('verification_status', 'verified'))
            ->with(['metricDefinition', 'evidence'])
            ->orderBy('metric_definition_id')
            ->get()
            ->map(fn ($m): array => [
                'id' => $m->id,
                'metric_code' => $m->metricDefinition->code,
                'metric_name' => $m->metricDefinition->name,
                'unit_type' => $m->metricDefinition->unit_type,
                'value_numeric' => (float) $m->value_numeric,
                'currency_code' => $m->currency_code,
                'unit_scale' => $m->unit_scale,
                'reporting_basis' => $m->reporting_basis,
                'financial_year_label' => $m->financial_year_label,
                'period_start' => $m->period_start?->format('Y-m-d'),
                'period_end' => $m->period_end?->format('Y-m-d'),
                'value_type' => $m->value_type,
                'verification_status' => $m->verification_status,
                'verified_at' => $m->verified_at?->toIso8601String(),
                'notes' => $m->notes,
                'evidence' => $m->evidence->map(fn ($e): array => [
                    'page_number' => $e->page_number,
                    'table_name' => $e->table_name,
                    'original_label' => $e->original_label,
                    'raw_value_text' => $e->raw_value_text,
                    'extraction_method' => $e->extraction_method,
                ])->values()->all(),
            ])
            ->values()
            ->all();

        return response()->json([
            'report_id' => $model->id,
            'metrics' => $metrics,
        ]);
    }

    public function jobs(Request $request, string $report): JsonResponse
    {
        $model = $this->findReport($report);
        Gate::forUser($request->user('api'))->authorize('view', $model);

        // Job rows hold file paths and raw error output, so public readers get an empty list.
        $seesInternals = Gate::forUser($request->user('api'))->allows('viewInternals', $model);

        return response()->json([
            'report_id' => $model->id,
            'jobs' => $seesInternals ? $model->ingestionJobs()->get() : [],
        ]);
    }

    public function updateMetadata(UpdateReportMetadataRequest $request, string $report): AnnualReportResource
    {
        $model = $this->findReport($report);
        Gate::authorize('confirmMetadata', $model);

        $validated = $request->validated();
        if (isset($validated['currency_code'])) {
            $validated['currency_code'] = strtoupper((string) $validated['currency_code']);
        }

        $model->update($validated);

        // Pass confirmed changes on to figures nobody has reviewed. Fields that did not change are left alone,
        // because a figure can carry its own unit scale read from its source page.
        $changed = array_intersect_key($model->getChanges(), array_flip([
            'financial_year_label', 'period_start', 'period_end', 'currency_code', 'unit_scale', 'reporting_basis',
        ]));
        if (($changed['unit_scale'] ?? null) === 'unknown') {
            unset($changed['unit_scale']);
        }
        if (array_key_exists('financial_year_label', $changed)) {
            $changed['financial_year_label'] ??= 'Unknown';
        }
        if ($changed !== []) {
            $model->financialMetrics()->where('verification_status', 'pending_review')->update($changed);
        }

        return new AnnualReportResource($model->fresh(['bank', 'uploader']));
    }

    public function publish(Request $request, string $report): AnnualReportResource
    {
        $model = $this->findReport($report);
        Gate::authorize('publish', $model);

        abort_if($model->verification_status !== 'verified', 422, 'Only a verified report can be published.');
        abort_if($model->indexed_at === null, 422, 'The report must finish processing before it can be published.');

        // Publishing twice keeps the original date and reviewer.
        if ($model->published_at === null) {
            $model->update(['published_at' => now(), 'published_by' => $request->user()->id]);
        }

        return new AnnualReportResource($model->load(['bank', 'uploader']));
    }

    public function unpublish(string $report): AnnualReportResource
    {
        $model = $this->findReport($report);
        Gate::authorize('publish', $model);

        $model->update(['published_at' => null, 'published_by' => null]);

        return new AnnualReportResource($model->load(['bank', 'uploader']));
    }

    private function findReport(string $identifier): AnnualReport
    {
        return AnnualReport::where('report_key', $identifier)
            ->when(ctype_digit($identifier), fn ($q) => $q->orWhere('id', (int) $identifier))
            ->firstOrFail();
    }
}
