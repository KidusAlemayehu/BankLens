<?php

namespace App\Console\Commands;

use App\Models\AnnualReport;
use App\Models\FinancialMetric;
use App\Models\ReportPage;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

class ExportLakehouseCommand extends Command
{
    protected $signature = 'banklens:export-lakehouse {--out= : Output directory for JSONL exports}';

    protected $description = 'Export public reports, pages, and verified metrics for the Databricks lakehouse (excludes private/unverified uploads)';

    public function handle(): int
    {
        $outDir = (string) ($this->option('out') ?: base_path('../lakehouse/exports'));
        File::ensureDirectoryExists($outDir);

        $reports = AnnualReport::with('bank')
            ->public()
            ->orderBy('report_key')
            ->get();

        $reportIds = $reports->pluck('id')->all();

        $reportsLines = $reports->map(fn (AnnualReport $r) => json_encode([
            'report_key' => $r->report_key,
            'title' => $r->title,
            'bank_slug' => $r->bank->slug,
            'bank_name' => $r->bank->name,
            'financial_year_label' => $r->financial_year_label,
            'currency_code' => $r->currency_code,
            'unit_scale' => $r->unit_scale,
            'reporting_basis' => $r->reporting_basis,
            'source_type' => $r->source_type,
            'verification_status' => $r->verification_status,
            'is_public' => true,
            'sha256' => $r->sha256,
            'page_count' => $r->page_count,
        ], JSON_UNESCAPED_SLASHES))->all();
        File::put($outDir.'/reports.jsonl', $reportsLines === [] ? '' : implode("\n", $reportsLines)."\n");

        $pagesHandle = fopen($outDir.'/pages.jsonl', 'wb');
        if ($pagesHandle === false) {
            $this->error("Unable to open {$outDir}/pages.jsonl");

            return self::FAILURE;
        }
        try {
            if ($reportIds !== []) {
                $reportKeyMap = $reports->pluck('report_key', 'id');
                ReportPage::whereIn('annual_report_id', $reportIds)
                    ->orderBy('annual_report_id')
                    ->orderBy('page_number')
                    ->chunk(200, function ($pages) use ($pagesHandle, $reportKeyMap): void {
                        foreach ($pages as $p) {
                            fwrite($pagesHandle, json_encode([
                                'report_key' => $reportKeyMap[$p->annual_report_id] ?? '',
                                'page_number' => $p->page_number,
                                'text_content' => $p->text_content,
                                'extraction_method' => $p->extraction_method,
                                'char_count' => $p->char_count,
                            ], JSON_UNESCAPED_SLASHES)."\n");
                        }
                    });
            }
        } finally {
            fclose($pagesHandle);
        }

        $metrics = $reportIds === []
            ? collect()
            : FinancialMetric::with(['annualReport.bank', 'metricDefinition', 'evidence'])
                ->whereIn('annual_report_id', $reportIds)
                ->where('verification_status', 'verified')
                ->orderBy('annual_report_id')
                ->orderBy('metric_definition_id')
                ->get();

        $metricLines = $metrics->map(fn (FinancialMetric $m) => json_encode([
            'report_key' => $m->annualReport->report_key,
            'bank_slug' => $m->annualReport->bank->slug,
            'bank_name' => $m->annualReport->bank->name,
            'financial_year_label' => $m->financial_year_label,
            'period_start' => $m->period_start?->toDateString(),
            'period_end' => $m->period_end?->toDateString(),
            'metric_code' => $m->metricDefinition->code,
            'metric_name' => $m->metricDefinition->name,
            'value_numeric' => (string) $m->value_numeric,
            'currency_code' => $m->currency_code,
            'unit_scale' => $m->unit_scale,
            'reporting_basis' => $m->reporting_basis,
            'figure_nature' => $m->figure_nature,
            'value_type' => $m->value_type,
            'verification_status' => $m->verification_status,
            'is_public' => true,
            'source_page_number' => $m->evidence->first()?->page_number,
            'verified_at' => $m->verified_at?->toIso8601String(),
        ], JSON_UNESCAPED_SLASHES))->all();
        File::put($outDir.'/metrics.jsonl', $metricLines === [] ? '' : implode("\n", $metricLines)."\n");

        $evalLines = [];
        foreach (['baseline', 'improved'] as $tag) {
            $evalPath = base_path("../evaluation/results/{$tag}.json");
            if (! is_file($evalPath)) {
                continue;
            }
            $data = json_decode((string) file_get_contents($evalPath), true);
            $ov = $data['extraction']['overall'] ?? null;
            if (! is_array($ov) || ($ov['total'] ?? 0) === 0) {
                continue;
            }
            $total = (float) $ov['total'];
            $evalLines[] = json_encode([
                'tag' => $tag,
                'evaluated_at' => date('c', (int) filemtime($evalPath)),
                'sample_size' => (int) $ov['total'],
                'value_accuracy' => round($ov['value_correct'] / $total, 4),
                'scale_accuracy' => round($ov['scale_correct'] / $total, 4),
                'page_accuracy' => round($ov['page_correct'] / $total, 4),
                'exact_accuracy' => round($ov['all_correct'] / $total, 4),
            ], JSON_UNESCAPED_SLASHES);
        }
        File::put($outDir.'/eval_accuracy.jsonl', $evalLines === [] ? '' : implode("\n", $evalLines)."\n");

        $this->info("Exported {$reports->count()} public reports and {$metrics->count()} verified metrics to {$outDir}");

        return self::SUCCESS;
    }
}
