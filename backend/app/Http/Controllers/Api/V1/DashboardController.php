<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Services\Financial\FinancialDataService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __construct(
        private readonly FinancialDataService $financialDataService,
    ) {}

    public function overview(Request $request): JsonResponse
    {
        $bankSlug = $request->query('bank');
        $yearLabel = $request->query('year');

        $payload = $this->financialDataService->buildOverview(
            is_string($bankSlug) && $bankSlug !== '' ? $bankSlug : null,
            is_string($yearLabel) && $yearLabel !== '' ? $yearLabel : null,
        );

        return response()->json($payload);
    }
}
