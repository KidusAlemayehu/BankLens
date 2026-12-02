<?php

namespace App\Console\Commands;

use App\Models\AnnualReport;
use App\Models\Bank;
use App\Models\FinancialMetric;
use App\Models\MetricDefinition;
use App\Models\User;
use App\Services\Rag\DocumentIndexer;
use App\Services\Reports\ReportIngestionService;
use Database\Seeders\MetricDefinitionSeeder;
use Database\Seeders\UserSeeder;
use Database\Seeders\VerifiedFinancialDataSeeder;
use Illuminate\Console\Command;
use Throwable;

class BootstrapSeededReportsCommand extends Command
{
    protected $signature = 'banklens:bootstrap-seeded {--with-embeddings : Also call configured Gemini embedding provider}';

    protected $description = 'Ensure core migrations, RBAC users, banks, metric definitions, and extracted pages/chunks for seeded reports exist on startup.';

    public function handle(ReportIngestionService $ingestionService, DocumentIndexer $indexer): int
    {
        $this->call('migrate', ['--force' => true]);

        if (MetricDefinition::count() === 0) {
            $this->info('Seeding metric definitions...');
            $this->call('db:seed', ['--class' => MetricDefinitionSeeder::class, '--force' => true]);
        }

        if (User::count() === 0) {
            $this->info('Seeding default RBAC users...');
            $this->call('db:seed', ['--class' => UserSeeder::class, '--force' => true]);
        }

        $dataRoot = rtrim((string) config('banklens.data_root'), '/');
        $manifestPath = $dataRoot . '/reports/manifest.json';

        if (! is_file($manifestPath)) {
            $this->warn("Seed manifest not found at {$manifestPath}; skipping seeded report bootstrap.");
            return self::SUCCESS;
        }

        $manifest = json_decode((string) file_get_contents($manifestPath), true);
        if (! is_array($manifest)) {
            $this->warn('Invalid manifest.json structure; skipping seeded report bootstrap.');
            return self::SUCCESS;
        }

        $withEmbeddings = (bool) $this->option('with-embeddings');

        foreach ($manifest as $item) {
            $reportKey = (string) ($item['report_id'] ?? '');
            if ($reportKey === '') {
                continue;
            }

            $bank = Bank::firstOrCreate(
                ['slug' => (string) $item['bank_slug']],
                [
                    'name' => (string) $item['bank_name'],
                    'short_name' => (string) $item['bank_name'],
                    'country' => (string) $item['country'],
                    'currency_code' => (string) $item['currency_code'],
                    'fiscal_year_end_month' => $item['bank_slug'] === 'coopbank-kenya' ? 12 : 6,
                    'fiscal_year_end_day' => $item['bank_slug'] === 'coopbank-kenya' ? 31 : 30,
                ]
            );

            $report = AnnualReport::firstOrCreate(
                ['report_key' => $reportKey],
                [
                    'bank_id' => $bank->id,
                    'source_type' => AnnualReport::SOURCE_SEEDED,
                    'title' => (string) $item['title'],
                    'financial_year_label' => (string) $item['financial_year_label'],
                    'period_start' => $item['period_start'] ?? null,
                    'period_end' => $item['period_end'] ?? null,
                    'currency_code' => (string) ($item['currency_code'] ?? $bank->currency_code),
                    'unit_scale' => 'thousands',
                    'reporting_basis' => $item['bank_slug'] === 'coopbank-kenya' ? 'consolidated' : 'bank_only',
                    'audit_status' => 'audited',
                    'source_url' => $item['source_url'] ?? null,
                    'local_path' => $item['local_path'] ?? null,
                    'sha256' => (string) $item['sha256'],
                    'file_size_bytes' => (int) ($item['file_size_bytes'] ?? 0),
                    'downloaded_at' => $item['downloaded_at_utc'] ?? null,
                    'mime_type' => 'application/pdf',
                    'extraction_status' => 'queued',
                    'verification_status' => 'verified',
                ]
            );

            $hasPages = $report->pages()->exists();
            $hasChunks = $report->documentChunks()->exists();

            if ($hasPages && $hasChunks && ! $withEmbeddings) {
                continue;
            }

            $jsonlPath = $dataRoot . '/extracted/' . $report->report_key . '.jsonl';
            if (is_file($jsonlPath)) {
                if (! $hasPages) {
                    $ingestionService->importFromJsonl($report, $jsonlPath);
                }
                $indexer->indexReport($report, $withEmbeddings);
                $report->update([
                    'extraction_status' => 'indexed',
                    'indexed_at' => $report->indexed_at ?? now(),
                ]);
                $this->info("{$report->report_key}: bootstrapped pages & chunks from JSONL.");
                continue;
            }

            try {
                $pdfPath = $ingestionService->resolveSafeReportPdfPath($report);
                if (is_file($pdfPath)) {
                    $this->info("{$report->report_key}: running Python PDF extraction on startup...");
                    $ingestionService->runPythonExtraction($report);
                    $indexer->indexReport($report, $withEmbeddings);
                    $report->update([
                        'extraction_status' => 'indexed',
                        'indexed_at' => $report->indexed_at ?? now(),
                    ]);
                    $this->info("{$report->report_key}: extracted and indexed cleanly.");
                    continue;
                }
            } catch (Throwable $e) {
                $this->warn("{$report->report_key}: skipped PDF extraction ({$e->getMessage()}).");
                continue;
            }

            $this->warn("{$report->report_key}: neither JSONL nor local PDF found; run extractor/download_reports.py when online.");
        }

        if (FinancialMetric::where('verification_status', 'verified')->count() === 0 && AnnualReport::where('source_type', AnnualReport::SOURCE_SEEDED)->count() >= 9) {
            $this->info('Seeding verified financial metrics...');
            $this->call('db:seed', ['--class' => VerifiedFinancialDataSeeder::class, '--force' => true]);
        }

        return self::SUCCESS;
    }
}
