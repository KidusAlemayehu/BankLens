<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBankRequest;
use App\Http\Resources\AnnualReportResource;
use App\Http\Resources\BankResource;
use App\Models\Bank;
use App\Services\Financial\FinancialDataService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class BankController extends Controller
{
    public function __construct(
        private readonly FinancialDataService $financialDataService,
    ) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $user = $request->user('api');
        $banks = Bank::withCount(['annualReports' => fn ($q) => $q->visibleTo($user)])
            ->with(['annualReports' => fn ($q) => $q->visibleTo($user)->orderBy('period_end')])
            ->orderBy('name')
            ->get();

        return BankResource::collection($banks);
    }

    public function store(StoreBankRequest $request): JsonResponse
    {
        Gate::authorize('create', Bank::class);

        $validated = $request->validated();
        $rawName = trim((string) preg_replace('/\s+/', ' ', $validated['name']));
        $normalizedIncoming = $this->normalizeBankName($rawName);
        $slug = Str::slug($rawName);

        $existing = Bank::all()->first(function (Bank $bank) use ($normalizedIncoming, $slug): bool {
            return $bank->slug === $slug
                || $this->normalizeBankName($bank->name) === $normalizedIncoming;
        });

        if ($existing !== null) {
            return response()->json([
                'message' => "A bank matching '{$existing->name}' is already registered.",
                'existing_bank' => new BankResource($existing),
            ], 409);
        }

        $shortName = ! empty($validated['short_name'])
            ? trim((string) $validated['short_name'])
            : $rawName;

        $bank = Bank::create([
            'slug' => $slug,
            'name' => $rawName,
            'short_name' => $shortName,
            'country' => trim((string) $validated['country']),
            'currency_code' => strtoupper((string) $validated['currency_code']),
            'fiscal_year_end_month' => (int) ($validated['fiscal_year_end_month'] ?? 12),
            'fiscal_year_end_day' => (int) ($validated['fiscal_year_end_day'] ?? 31),
            'website_url' => $validated['website_url'] ?? null,
            'notes' => $validated['notes'] ?? null,
        ]);

        return (new BankResource($bank))
            ->response()
            ->setStatusCode(201);
    }

    public function show(Request $request, string $bank): BankResource
    {
        $model = $this->findBank($bank);
        $user = $request->user('api');
        $model->load(['annualReports' => fn ($q) => $q->visibleTo($user)->orderBy('period_end')]);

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

    public function reports(Request $request, string $bank): AnonymousResourceCollection
    {
        $model = $this->findBank($bank);
        $reports = $model->annualReports()
            ->visibleTo($request->user('api'))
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

    private function normalizeBankName(string $name): string
    {
        $lower = mb_strtolower($name);
        $stripped = preg_replace('/\b(s\.?c\.?|plc|ltd|limited|share\s+company|inc)\b/i', '', $lower) ?? $lower;
        $alnum = preg_replace('/[^a-z0-9]+/', '', $stripped) ?? $stripped;

        return trim($alnum);
    }
}
