<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\AnnualReportResource;
use App\Models\AnnualReport;
use App\Models\ReportPage;
use App\Services\Reports\ReportIngestionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ReportController extends Controller
{
    public function __construct(
        private readonly ReportIngestionService $ingestionService,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $query = AnnualReport::query()
            ->with('bank')
            ->withCount(['pages', 'documentChunks', 'financialMetrics'])
            ->orderBy('bank_id')
            ->orderBy('period_end');

        if ($request->filled('bank')) {
            $slug = (string) $request->query('bank');
            $query->whereHas('bank', fn ($q) => $q->where('slug', $slug));
        }

        if ($request->filled('year')) {
            $query->where('financial_year_label', (string) $request->query('year'));
        }

        return AnnualReportResource::collection($query->paginate(20));
    }

    public function show(string $report): AnnualReportResource
    {
        $model = $this->findReport($report);
        $model->load('bank')->loadCount(['pages', 'documentChunks', 'financialMetrics']);

        return new AnnualReportResource($model);
    }

    public function page(string $report, int $page): JsonResponse
    {
        $model = $this->findReport($report);
        $reportPage = ReportPage::where('annual_report_id', $model->id)
            ->where('page_number', $page)
            ->firstOrFail();

        return response()->json([
            'report' => new AnnualReportResource($model->load('bank')),
            'page_number' => $reportPage->page_number,
            'text_content' => $reportPage->text_content,
            'tables' => $reportPage->tables_json ?? [],
            'extraction_method' => $reportPage->extraction_method,
            'char_count' => $reportPage->char_count,
            'warnings' => $reportPage->warnings_json ?? [],
        ]);
    }

    public function pdf(string $report): BinaryFileResponse
    {
        $model = $this->findReport($report);
        $localPath = $model->local_path;
        if (str_starts_with($localPath, 'data/')) {
            $localPath = substr($localPath, 5);
        }

        $safePath = $this->ingestionService->resolveSafeDataPath($localPath);

        return response()->file($safePath, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="' . basename($safePath) . '"',
        ]);
    }

    private function findReport(string $identifier): AnnualReport
    {
        return AnnualReport::where('report_key', $identifier)
            ->when(ctype_digit($identifier), fn ($q) => $q->orWhere('id', (int) $identifier))
            ->firstOrFail();
    }
}
