<?php

namespace App\Services\Reports;

use App\Models\AnnualReport;
use App\Models\IngestionJob;
use App\Models\ReportPage;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use InvalidArgumentException;
use RuntimeException;
use Symfony\Component\Process\Process;
use Throwable;

class ReportIngestionService
{
    public function resolveSafeDataPath(string $relativeOrAbsolutePath): string
    {
        $root = realpath((string) config('banklens.data_root'));
        if ($root === false) {
            throw new RuntimeException('Configured data_root does not exist.');
        }

        $candidate = str_starts_with($relativeOrAbsolutePath, '/')
            ? $relativeOrAbsolutePath
            : $root . DIRECTORY_SEPARATOR . ltrim($relativeOrAbsolutePath, '/');

        $real = realpath($candidate);
        if ($real === false) {
            throw new InvalidArgumentException("Target path does not exist: {$relativeOrAbsolutePath}");
        }

        if (! str_starts_with($real, $root . DIRECTORY_SEPARATOR) && $real !== $root) {
            throw new InvalidArgumentException('Path traversal outside data_root is forbidden.');
        }

        return $real;
    }

    public function resolveSafeReportPdfPath(AnnualReport $report): string
    {
        if ($report->storage_disk === config('banklens.uploads.disk', 'reports_private') && ! empty($report->stored_filename)) {
            $disk = Storage::disk($report->storage_disk);
            $filename = basename($report->stored_filename);
            if ($filename !== $report->stored_filename || ! $disk->exists($filename)) {
                throw new InvalidArgumentException('Uploaded report file not found in private storage.');
            }

            $root = realpath($disk->path(''));
            $full = realpath($disk->path($filename));
            if ($root === false || $full === false || ! str_starts_with($full, $root . DIRECTORY_SEPARATOR)) {
                throw new InvalidArgumentException('Path traversal outside private storage disk is forbidden.');
            }

            return $full;
        }

        $dataRoot = realpath((string) config('banklens.data_root'));
        $localPath = (string) $report->local_path;
        if (str_starts_with($localPath, 'data/')) {
            $localPath = substr($localPath, 5);
        }

        return $this->resolveSafeDataPath($dataRoot . '/' . ltrim($localPath, '/'));
    }

    public function runPythonExtraction(AnnualReport $report, ?IngestionJob $job = null): array
    {
        $report->update(['extraction_status' => 'extracting']);

        $isPrivateUpload = $report->storage_disk === config('banklens.uploads.disk', 'reports_private')
            && ! empty($report->stored_filename);

        if ($isPrivateUpload) {
            $disk = Storage::disk($report->storage_disk);
            if (! $disk->directoryExists('extracted')) {
                $disk->makeDirectory('extracted');
            }
            $allowedRoot = realpath($disk->path(''));
            if ($allowedRoot === false) {
                throw new RuntimeException('Private reports storage root does not exist.');
            }
            $pdfPath = $this->resolveSafeReportPdfPath($report);
            $outJsonl = $allowedRoot . '/extracted/' . basename($report->report_key) . '.jsonl';
        } else {
            $allowedRoot = realpath((string) config('banklens.data_root'));
            if ($allowedRoot === false) {
                throw new RuntimeException('Configured data_root does not exist.');
            }
            $pdfPath = $this->resolveSafeReportPdfPath($report);
            $outJsonl = $allowedRoot . '/extracted/' . basename($report->report_key) . '.jsonl';
        }

        $python = (string) config('banklens.extractor_python');
        $script = (string) config('banklens.extractor_script');

        $process = new Process([
            $python,
            $script,
            'extract',
            '--pdf',
            $pdfPath,
            '--out',
            $outJsonl,
            '--report-id',
            $report->report_key,
            '--allowed-root',
            $allowedRoot,
        ]);
        $process->setEnv([
            'PYTHONPATH' => dirname($script),
        ]);
        $process->setTimeout((int) config('banklens.extraction_timeout_seconds', 300));
        $process->run();

        if (! $process->isSuccessful()) {
            throw new RuntimeException('Python extraction failed: ' . trim($process->getErrorOutput() ?: $process->getOutput()));
        }

        $summary = json_decode(trim($process->getOutput()), true);
        if (! is_array($summary)) {
            throw new RuntimeException('Invalid JSON summary returned by extractor CLI.');
        }

        $imported = $this->importFromJsonl($report, $outJsonl);
        if ($job !== null) {
            $job->update([
                'progress_percent' => 60,
                'metadata_json' => array_merge($job->metadata_json ?? [], [
                    'extraction_summary' => $summary,
                    'pages_imported' => $imported,
                ]),
            ]);
        }

        return $summary;
    }

    public function importFromJsonl(AnnualReport $report, string $jsonlPath): int
    {
        if (! is_file($jsonlPath)) {
            throw new InvalidArgumentException("Extraction artifact not found: {$jsonlPath}");
        }

        $handle = fopen($jsonlPath, 'rb');
        if ($handle === false) {
            throw new RuntimeException("Unable to open JSONL artifact: {$jsonlPath}");
        }

        $count = 0;
        try {
            DB::transaction(function () use ($handle, $report, &$count): void {
                while (($line = fgets($handle)) !== false) {
                    $trimmed = trim($line);
                    if ($trimmed === '') {
                        continue;
                    }

                    $payload = json_decode($trimmed, true);
                    if (! is_array($payload) || ! isset($payload['page_number'])) {
                        continue;
                    }

                    ReportPage::updateOrCreate(
                        [
                            'annual_report_id' => $report->id,
                            'page_number' => (int) $payload['page_number'],
                        ],
                        [
                            'text_content' => (string) ($payload['text'] ?? ''),
                            'tables_json' => $payload['tables'] ?? [],
                            'extraction_method' => (string) ($payload['extraction_method'] ?? 'pymupdf'),
                            'char_count' => (int) ($payload['char_count'] ?? 0),
                            'warnings_json' => $payload['warnings'] ?? [],
                        ]
                    );
                    $count++;
                }

                $report->update([
                    'page_count' => $count,
                    'extraction_status' => 'extracted',
                ]);
            });
        } finally {
            fclose($handle);
        }

        return $count;
    }

    public function markJobFailed(IngestionJob $job, Throwable $e, ?AnnualReport $report = null): void
    {
        $job->update([
            'status' => 'failed',
            'error_message' => mb_substr($e->getMessage(), 0, 2000),
            'completed_at' => now(),
        ]);

        if ($report !== null) {
            $report->update(['extraction_status' => 'failed']);
        }
    }
}
