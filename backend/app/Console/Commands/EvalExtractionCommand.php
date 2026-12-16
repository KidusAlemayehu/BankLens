<?php

namespace App\Console\Commands;

use App\Models\AnnualReport;
use App\Models\FinancialMetric;
use App\Services\Reports\CandidateMetricExtractorService;
use Illuminate\Console\Command;

class EvalExtractionCommand extends Command
{
    protected $signature = 'banklens:eval-extraction';

    protected $description = 'Evaluate CandidateMetricExtractorService against verified reported metrics on seeded reports';

    public function handle(CandidateMetricExtractorService $extractor): int
    {
        $reports = AnnualReport::with('bank')
            ->where('source_type', 'seeded')
            ->orderBy('report_key')
            ->get();

        $overall = [
            'total' => 0,
            'extracted' => 0,
            'value_correct' => 0,
            'scale_correct' => 0,
            'page_correct' => 0,
            'all_correct' => 0,
        ];
        $byBank = [];
        $byMetric = [];
        $failures = [];

        foreach ($reports as $report) {
            $candidates = $extractor->extractCandidatesDryRun($report);
            $verifiedMetrics = FinancialMetric::with(['metricDefinition', 'evidence'])
                ->where('annual_report_id', $report->id)
                ->where('value_type', 'reported')
                ->where('verification_status', 'verified')
                ->get();

            foreach ($verifiedMetrics as $verified) {
                $code = $verified->metricDefinition->code;
                $bankSlug = $report->bank->slug;
                $expectedValue = (float) $verified->value_numeric;
                $expectedScale = (string) $verified->unit_scale;
                $expectedPage = $verified->evidence->first()?->page_number;

                $cand = $candidates[$code] ?? null;
                $extracted = $cand !== null;
                $actualValue = $extracted ? (float) $cand['value'] : null;
                $actualScale = $extracted ? (string) ($cand['resolved_scale'] ?? 'unknown') : null;
                $actualPage = $extracted ? (int) $cand['page_number'] : null;

                $valueMatch = $extracted && abs($actualValue - $expectedValue) <= max(0.5, abs($expectedValue) * 0.0001);
                $scaleMatch = $extracted && $actualScale === $expectedScale;
                $pageMatch = $extracted && $expectedPage !== null && $actualPage === (int) $expectedPage;
                $allMatch = $valueMatch && $scaleMatch && $pageMatch;

                foreach ([&$overall, &$byBank[$bankSlug], &$byMetric[$code]] as &$bucket) {
                    if ($bucket === null) {
                        $bucket = [
                            'total' => 0,
                            'extracted' => 0,
                            'value_correct' => 0,
                            'scale_correct' => 0,
                            'page_correct' => 0,
                            'all_correct' => 0,
                        ];
                    }
                    $bucket['total']++;
                    if ($extracted) {
                        $bucket['extracted']++;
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

                if (! $allMatch) {
                    $reasons = [];
                    if (! $extracted) {
                        $reasons[] = 'missing';
                    } else {
                        if (! $valueMatch) {
                            $reasons[] = 'wrong_value';
                        }
                        if (! $scaleMatch) {
                            $reasons[] = 'wrong_scale';
                        }
                        if (! $pageMatch) {
                            $reasons[] = 'wrong_page';
                        }
                    }

                    $failures[] = [
                        'report_key' => $report->report_key,
                        'bank_slug' => $bankSlug,
                        'metric_code' => $code,
                        'reasons' => $reasons,
                        'expected' => [
                            'value' => $expectedValue,
                            'scale' => $expectedScale,
                            'page' => $expectedPage,
                        ],
                        'actual' => $extracted ? [
                            'value' => $actualValue,
                            'scale' => $actualScale,
                            'page' => $actualPage,
                            'table_name' => $cand['table_name'] ?? null,
                        ] : null,
                    ];
                }
            }
        }

        $payload = [
            'overall' => $overall,
            'by_bank' => $byBank,
            'by_metric' => $byMetric,
            'failures' => $failures,
        ];

        $this->line(json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

        return self::SUCCESS;
    }
}
