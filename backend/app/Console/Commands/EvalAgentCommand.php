<?php

namespace App\Console\Commands;

use App\Models\AnnualReport;
use App\Models\FinancialMetric;
use App\Services\Reports\ExtractionReviewAgentService;
use Illuminate\Console\Command;

class EvalAgentCommand extends Command
{
    protected $signature = 'banklens:eval-agent {--fake : Use deterministic offline agent}';

    protected $description = 'Evaluate ExtractionReviewAgentService on the 90 verified Phase 3 metrics without leakage';

    public function handle(ExtractionReviewAgentService $agent): int
    {
        $reports = AnnualReport::with('bank')
            ->where('source_type', 'seeded')
            ->orderBy('report_key')
            ->get();

        $overall = [
            'total' => 0,
            'proposed' => 0,
            'value_correct' => 0,
            'scale_correct' => 0,
            'page_correct' => 0,
            'all_correct' => 0,
            'total_tokens' => 0,
            'total_elapsed_ms' => 0,
        ];
        $byBank = [];

        foreach ($reports as $report) {
            $verifiedMetrics = FinancialMetric::with(['metricDefinition', 'evidence'])
                ->where('annual_report_id', $report->id)
                ->where('value_type', 'reported')
                ->where('verification_status', 'verified')
                ->get();

            $codes = $verifiedMetrics->map(fn ($m) => $m->metricDefinition->code)->values()->all();
            $res = $agent->proposeForReport($report, $codes, (bool) $this->option('fake'), false);
            $byCode = collect($res['proposals'])->keyBy('metric_code');

            $overall['total_tokens'] += $res['tokens_used'];
            $overall['total_elapsed_ms'] += $res['elapsed_ms'];

            foreach ($verifiedMetrics as $verified) {
                $code = $verified->metricDefinition->code;
                $bankSlug = $report->bank->slug;
                $expectedValue = (float) $verified->value_numeric;
                $expectedScale = (string) $verified->unit_scale;
                $expectedPage = $verified->evidence->first()?->page_number;

                $prop = $byCode->get($code);
                $proposed = $prop !== null;
                $valueMatch = $proposed && abs((float) $prop['value'] - $expectedValue) <= max(0.5, abs($expectedValue) * 0.0001);
                $scaleMatch = $proposed && $prop['unit_scale'] === $expectedScale;
                $pageMatch = $proposed && $expectedPage !== null && (int) $prop['page_number'] === (int) $expectedPage;
                $allMatch = $valueMatch && $scaleMatch && $pageMatch;

                foreach ([&$overall, &$byBank[$bankSlug]] as &$bucket) {
                    if ($bucket === null) {
                        $bucket = [
                            'total' => 0,
                            'proposed' => 0,
                            'value_correct' => 0,
                            'scale_correct' => 0,
                            'page_correct' => 0,
                            'all_correct' => 0,
                        ];
                    }
                    $bucket['total']++;
                    if ($proposed) {
                        $bucket['proposed']++;
                    }
                    if ($valueMatch) {
                        $bucket['value_correct']++;
                    }
                    if ($scaleMatch) {
                        $bucket['scale_correct']++;
                    }
                    if ($pageMatch) {
                        $bucket['page_correct']++;
                    }
                    if ($allMatch) {
                        $bucket['all_correct']++;
                    }
                }
                unset($bucket);
            }
        }

        $this->line(json_encode([
            'overall' => $overall,
            'by_bank' => $byBank,
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

        return self::SUCCESS;
    }
}
