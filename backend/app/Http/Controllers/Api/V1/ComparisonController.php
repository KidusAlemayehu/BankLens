<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ComparisonRequest;
use App\Services\Financial\FinancialDataService;
use Illuminate\Http\JsonResponse;

class ComparisonController extends Controller
{
    public function __construct(
        private readonly FinancialDataService $financialDataService,
    ) {}

    public function index(ComparisonRequest $request): JsonResponse
    {
        $banks = $this->parseCsv($request->validated('banks'));
        $metrics = $this->parseCsv((string) ($request->validated('metrics') ?? ''));
        $years = $this->parseCsv((string) ($request->validated('years') ?? ''));

        return response()->json(
            $this->financialDataService->buildComparison($banks, $metrics, $years)
        );
    }

    /**
     * @return array<int, string>
     */
    private function parseCsv(string $raw): array
    {
        return array_values(array_filter(array_map('trim', explode(',', $raw)), fn (string $v) => $v !== ''));
    }
}
