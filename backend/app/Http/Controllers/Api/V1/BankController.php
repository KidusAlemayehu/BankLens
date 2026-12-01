<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\AnnualReportResource;
use App\Http\Resources\BankResource;
use App\Models\Bank;
use App\Services\Financial\FinancialDataService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class BankController extends Controller
{
    public function __construct(
        private readonly FinancialDataService $financialDataService,
    ) {}

    public function index(): AnonymousResourceCollection
    {
        $banks = Bank::withCount('annualReports')
            ->with(['annualReports' => fn ($q) => $q->orderBy('period_end')])
            ->orderBy('name')
            ->get();

        return BankResource::collection($banks);
    }

    public function show(string $bank): BankResource
    {
        $model = $this->findBank($bank);
        $model->load(['annualReports' => fn ($q) => $q->orderBy('period_end')]);

        return new BankResource($model);
    }

    public function financials(Request $request, string $bank): JsonResponse
    {
        $model = $this->findBank($bank);
        $year = $request->query('year');

        $overview = $this->financialDataService->buildOverview(
            $model->slug,
            is_string($year) && $year !== '' ? $year : null,
        );

        return response()->json([
            'bank' => new BankResource($model),
            'periods' => $overview['series_by_bank'][0]['periods'] ?? [],
            'comparability' => $overview['comparability'],
        ]);
    }

    public function reports(string $bank): AnonymousResourceCollection
    {
        $model = $this->findBank($bank);
        $reports = $model->annualReports()
            ->withCount(['pages', 'documentChunks', 'financialMetrics'])
            ->orderBy('period_end')
            ->paginate(20);

        return AnnualReportResource::collection($reports);
    }

    private function findBank(string $identifier): Bank
    {
        return Bank::where('slug', $identifier)
            ->when(ctype_digit($identifier), fn ($q) => $q->orWhere('id', (int) $identifier))
            ->firstOrFail();
    }
}
