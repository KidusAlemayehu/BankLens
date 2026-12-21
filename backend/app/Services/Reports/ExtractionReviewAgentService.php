<?php

namespace App\Services\Reports;

use App\Models\AnnualReport;
use App\Models\FinancialMetric;
use App\Models\MetricDefinition;
use App\Models\MetricEvidence;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Validator;
use RuntimeException;

class ExtractionReviewAgentService
{
    private const ALLOWED_SCALES = ['units', 'thousands', 'millions', 'billions', 'unknown'];

    /**
     * Run the bounded Python extraction-review agent for missing or uncertain metrics.
     *
     * @param  array<int, string>|null  $targetMetrics
     * @return array{proposals: array<int, array<string, mixed>>, tokens_used: int, elapsed_ms: int}
     */
    public function proposeForReport(
        AnnualReport $report,
        ?array $targetMetrics = null,
        bool $fake = false,
        bool $persist = true,
    ): array {
        $definitions = MetricDefinition::where('is_derived', false)->get()->keyBy('code');

        if ($targetMetrics === null) {
            $existingVerified = FinancialMetric::where('annual_report_id', $report->id)
                ->where('value_type', 'reported')
                ->whereIn('verification_status', ['verified', 'rejected'])
                ->pluck('metric_definition_id')
                ->all();

            $targetMetrics = $definitions
                ->filter(fn (MetricDefinition $def) => ! in_array($def->id, $existingVerified, true))
                ->keys()
                ->values()
                ->all();
        }

        if ($targetMetrics === []) {
            return ['proposals' => [], 'tokens_used' => 0, 'elapsed_ms' => 0];
        }

        // Leakage guard: only include verified metrics from strictly PRIOR reports of the same bank.
        $priorYear = [];
        $priorMetrics = FinancialMetric::with(['metricDefinition', 'evidence'])
            ->where('bank_id', $report->bank_id)
            ->where('annual_report_id', '!=', $report->id)
            ->when($report->period_end !== null, fn ($q) => $q->where('period_end', '<', $report->period_end))
            ->where('value_type', 'reported')
            ->where('verification_status', 'verified')
            ->orderByDesc('period_end')
            ->get();

        foreach ($priorMetrics as $pm) {
            $code = $pm->metricDefinition->code;
            if (! isset($priorYear[$code])) {
                $priorYear[$code] = [
                    'value' => (float) $pm->value_numeric,
                    'unit_scale' => $pm->unit_scale,
                    'financial_year_label' => $pm->financial_year_label,
                    'page_number' => $pm->evidence->first()?->page_number,
                ];
            }
        }

        $pages = $report->pages()
            ->orderBy('page_number')
            ->get(['page_number', 'text_content', 'tables_json'])
            ->map(fn ($p) => [
                'page_number' => $p->page_number,
                'text_content' => $p->text_content,
                'tables_json' => $p->tables_json ?? [],
            ])
            ->all();

        $payload = [
            'report_key' => $report->report_key,
            'bank_name' => $report->bank->name,
            'financial_year_label' => $report->financial_year_label,
            'target_metrics' => $targetMetrics,
            'prior_year_verified' => (object) $priorYear,
            'pages' => $pages,
        ];

        $tmpFile = tempnam(sys_get_temp_dir(), 'banklens_agent_');
        if ($tmpFile === false) {
            throw new RuntimeException('Unable to create temporary agent input file.');
        }

        try {
            file_put_contents($tmpFile, json_encode($payload, JSON_UNESCAPED_SLASHES));

            $python = (string) config('banklens.extractor_python', 'python3');
            $script = base_path('../extractor/agent_cli.py');
            $cmd = [$python, $script, '--input', $tmpFile];
            if ($fake) {
                $cmd[] = '--fake';
            }

            $result = Process::timeout(60)->run($cmd);
            if (! $result->successful()) {
                throw new RuntimeException('Extraction review agent failed: '.$result->errorOutput());
            }

            $decoded = json_decode($result->output(), true);
            if (! is_array($decoded) || ! is_array($decoded['proposals'] ?? null)) {
                throw new RuntimeException('Extraction review agent returned invalid JSON.');
            }

            $validated = [];
            foreach ($decoded['proposals'] as $rawProposal) {
                if (! is_array($rawProposal)) {
                    continue;
                }
                $v = Validator::make($rawProposal, [
                    'metric_code' => ['required', 'string'],
                    'value' => ['required', 'numeric'],
                    'unit_scale' => ['required', 'in:'.implode(',', self::ALLOWED_SCALES)],
                    'page_number' => ['required', 'integer', 'min:1'],
                    'evidence_text' => ['required', 'string', 'max:500'],
                    'rationale' => ['required', 'string', 'max:400'],
                    'unresolved_concerns' => ['sometimes', 'array'],
                ]);
                if (! $v->fails() && $definitions->has($rawProposal['metric_code'])) {
                    $validated[] = $rawProposal;
                }
            }

            if ($persist && $validated !== []) {
                $this->persistProposals($report, $definitions, $validated);
            }

            return [
                'proposals' => $validated,
                'tokens_used' => (int) ($decoded['tokens_used'] ?? 0),
                'elapsed_ms' => (int) ($decoded['elapsed_ms'] ?? 0),
            ];
        } finally {
            @unlink($tmpFile);
        }
    }

    /**
     * @param  Collection<string, MetricDefinition>  $definitions
     * @param  array<int, array<string, mixed>>  $proposals
     */
    private function persistProposals(AnnualReport $report, $definitions, array $proposals): void
    {
        DB::transaction(function () use ($report, $definitions, $proposals): void {
            foreach ($proposals as $p) {
                $def = $definitions->get($p['metric_code']);
                if ($def === null) {
                    continue;
                }

                $existing = FinancialMetric::where('annual_report_id', $report->id)
                    ->where('metric_definition_id', $def->id)
                    ->where('figure_nature', 'current')
                    ->first();

                if ($existing !== null && $existing->verification_status !== 'pending_review') {
                    continue;
                }

                $concerns = array_filter(array_map('strval', $p['unresolved_concerns'] ?? []));
                $noteParts = ['AI Proposal: '.trim((string) $p['rationale'])];
                if ($concerns !== []) {
                    $noteParts[] = 'Concerns: '.implode('; ', $concerns);
                }

                $metric = FinancialMetric::updateOrCreate(
                    [
                        'annual_report_id' => $report->id,
                        'metric_definition_id' => $def->id,
                        'figure_nature' => 'current',
                        'reporting_basis' => $report->reporting_basis ?: 'unknown',
                    ],
                    [
                        'bank_id' => $report->bank_id,
                        'period_start' => $report->period_start,
                        'period_end' => $report->period_end,
                        'financial_year_label' => $report->financial_year_label ?: 'Unknown',
                        'value_numeric' => number_format((float) $p['value'], 4, '.', ''),
                        'currency_code' => $report->currency_code ?: $report->bank->currency_code,
                        'unit_scale' => (string) $p['unit_scale'],
                        'value_type' => 'reported',
                        'verification_status' => 'pending_review',
                        'notes' => implode(' | ', $noteParts),
                    ]
                );

                MetricEvidence::updateOrCreate(
                    [
                        'financial_metric_id' => $metric->id,
                        'page_number' => (int) $p['page_number'],
                    ],
                    [
                        'annual_report_id' => $report->id,
                        'table_name' => 'AI Extraction Review Agent',
                        'original_label' => $def->name,
                        'raw_value_text' => (string) $p['evidence_text'],
                        'extraction_method' => 'agent_proposal',
                        'notes' => implode(' | ', $noteParts),
                    ]
                );
            }
        });
    }
}
