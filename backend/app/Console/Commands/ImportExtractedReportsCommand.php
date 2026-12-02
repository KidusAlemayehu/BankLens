<?php

namespace App\Console\Commands;

use App\Models\AnnualReport;
use App\Models\Bank;
use App\Services\Rag\DocumentIndexer;
use App\Services\Reports\ReportIngestionService;
use Illuminate\Console\Command;

class ImportExtractedReportsCommand extends Command
{
    protected $signature = 'banklens:import-reports {--with-embeddings : Also call configured embedding provider}';

    protected $description = 'Register banks and annual reports from data/reports/manifest.json, import extracted JSONL pages, and build document chunks.';

    public function handle(ReportIngestionService $ingestionService, DocumentIndexer $indexer): int
    {
        $dataRoot = rtrim((string) config('banklens.data_root'), '/');
        $manifestPath = $dataRoot . '/reports/manifest.json';

        if (! is_file($manifestPath)) {
            $this->error("Manifest not found at {$manifestPath}");
            return self::FAILURE;
        }

        $manifest = json_decode((string) file_get_contents($manifestPath), true);
        if (! is_array($manifest)) {
            $this->error('Invalid manifest.json structure.');
            return self::FAILURE;
        }

        $bankMeta = [
            'zemen-bank' => [
                'short_name' => 'Zemen Bank',
                'fiscal_year_end_month' => 6,
                'fiscal_year_end_day' => 30,
                'website_url' => 'https://zemenbank.com',
                'notes' => 'Ethiopian private commercial bank reporting in ETB for fiscal years ending 30 June.',
            ],
            'coopbank-oromia' => [
                'short_name' => 'Coopbank Oromia',
                'fiscal_year_end_month' => 6,
                'fiscal_year_end_day' => 30,
                'website_url' => 'https://coopbankoromia.com.et',
                'notes' => 'Ethiopian private commercial bank reporting in ETB for fiscal years ending 30 June.',
            ],
            'coopbank-kenya' => [
                'short_name' => 'Co-op Bank Kenya',
                'fiscal_year_end_month' => 12,
                'fiscal_year_end_day' => 31,
                'website_url' => 'https://www.co-opbank.co.ke',
                'notes' => 'Kenyan commercial banking group reporting in KES for calendar years ending 31 December (integrated reports).',
            ],
        ];

        $withEmbeddings = (bool) $this->option('with-embeddings');

        foreach ($manifest as $item) {
            $slug = (string) $item['bank_slug'];
            $extra = $bankMeta[$slug] ?? [
                'short_name' => $item['bank_name'],
                'fiscal_year_end_month' => 6,
                'fiscal_year_end_day' => 30,
                'website_url' => null,
                'notes' => null,
            ];

            $bank = Bank::updateOrCreate(
                ['slug' => $slug],
                [
                    'name' => $item['bank_name'],
                    'short_name' => $extra['short_name'],
                    'country' => $item['country'],
                    'currency_code' => $item['currency_code'],
                    'fiscal_year_end_month' => $extra['fiscal_year_end_month'],
                    'fiscal_year_end_day' => $extra['fiscal_year_end_day'],
                    'website_url' => $extra['website_url'],
                    'notes' => $extra['notes'],
                ]
            );

            $report = AnnualReport::updateOrCreate(
                ['report_key' => $item['report_id']],
                [
                    'bank_id' => $bank->id,
                    'title' => $item['title'],
                    'financial_year_label' => $item['financial_year_label'],
                    'period_start' => $item['period_start'],
                    'period_end' => $item['period_end'],
                    'currency_code' => $item['currency_code'],
                    'unit_scale' => $slug === 'coopbank-kenya' ? 'thousands' : 'thousands',
                    'reporting_basis' => $slug === 'coopbank-kenya' ? 'consolidated' : 'bank_only',
                    'audit_status' => 'audited',
                    'source_url' => $item['source_url'],
                    'local_path' => $item['local_path'],
                    'sha256' => $item['sha256'],
                    'file_size_bytes' => $item['file_size_bytes'],
                    'downloaded_at' => $item['downloaded_at_utc'],
                ]
            );

            $jsonlPath = $dataRoot . '/extracted/' . $report->report_key . '.jsonl';
            if (is_file($jsonlPath)) {
                $pagesCount = $ingestionService->importFromJsonl($report, $jsonlPath);
                $chunkStats = $indexer->indexReport($report, $withEmbeddings);
                $this->info("{$report->report_key}: imported {$pagesCount} pages, {$chunkStats['chunks_total']} chunks (embedded={$chunkStats['chunks_embedded']}).");
            } else {
                try {
                    $ingestionService->resolveSafeReportPdfPath($report);
                    $this->info("{$report->report_key}: JSONL missing; extracting from local PDF...");
                    $pagesCount = $ingestionService->runPythonExtraction($report)['pages_imported'];
                    $chunkStats = $indexer->indexReport($report, $withEmbeddings);
                    $report->update(['extraction_status' => 'indexed', 'indexed_at' => now()]);
                    $this->info("{$report->report_key}: extracted {$pagesCount} pages, {$chunkStats['chunks_total']} chunks (embedded={$chunkStats['chunks_embedded']}).");
                } catch (\Throwable) {
                    $this->warn("{$report->report_key}: missing JSONL at {$jsonlPath} and local PDF unavailable.");
                }
            }
        }

        return self::SUCCESS;
    }
}
