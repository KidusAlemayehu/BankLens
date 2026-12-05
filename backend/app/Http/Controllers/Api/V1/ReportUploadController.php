<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\UploadReportRequest;
use App\Http\Resources\AnnualReportResource;
use App\Jobs\ProcessAnnualReport;
use App\Models\AnnualReport;
use App\Models\Bank;
use App\Models\IngestionJob;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ReportUploadController extends Controller
{
    public function store(UploadReportRequest $request): JsonResponse
    {
        Gate::authorize('upload', AnnualReport::class);

        /** @var User $user */
        $user = $request->user();
        $validated = $request->validated();
        $file = $request->file('file');

        if ($file === null || ! $file->isValid()) {
            return response()->json(['message' => 'Uploaded file is invalid.'], 422);
        }

        $realPath = $file->getRealPath();
        if ($realPath === false) {
            return response()->json(['message' => 'Unable to read uploaded file stream.'], 422);
        }

        // Verify actual PDF magic header (%PDF-), not just extension or client header.
        $handle = fopen($realPath, 'rb');
        $magic = $handle !== false ? fread($handle, 5) : '';
        if ($handle !== false) {
            fclose($handle);
        }
        if ($magic !== '%PDF-') {
            return response()->json([
                'message' => 'Invalid file content: uploaded document does not have a valid %PDF- header.',
            ], 422);
        }

        $sha256 = hash_file('sha256', $realPath);
        if ($sha256 === false) {
            return response()->json(['message' => 'Unable to compute SHA-256 checksum.'], 500);
        }

        $duplicate = AnnualReport::where('sha256', $sha256)->first();
        if ($duplicate !== null) {
            return response()->json([
                'message' => 'Duplicate document detected: an annual report with this SHA-256 checksum already exists.',
                'status' => 'duplicate',
                // The uploader may not be allowed to see the report that already holds this file.
                'existing_report' => Gate::allows('view', $duplicate)
                    ? new AnnualReportResource($duplicate->load('bank'))
                    : null,
            ], 409);
        }

        $bank = Bank::findOrFail((int) $validated['bank_id']);
        $disk = (string) config('banklens.uploads.disk', 'reports_private');
        $storedFilename = Str::uuid()->toString().'.pdf';
        $originalFilename = basename((string) $file->getClientOriginalName());
        $fileSize = (int) $file->getSize();
        $mimeType = (string) ($file->getMimeType() ?: 'application/pdf');

        Storage::disk($disk)->putFileAs('', $file, $storedFilename);

        $fyLabel = ! empty($validated['financial_year_label'])
            ? trim((string) $validated['financial_year_label'])
            : 'Unknown';
        $title = ! empty($validated['title'])
            ? trim((string) $validated['title'])
            : sprintf('%s Annual Report (%s)', $bank->short_name, $fyLabel);

        $generateEmbeddings = array_key_exists('generate_embeddings', $validated)
            ? (bool) $validated['generate_embeddings']
            : true;

        [$report, $job] = DB::transaction(function () use (
            $bank,
            $user,
            $validated,
            $title,
            $fyLabel,
            $originalFilename,
            $storedFilename,
            $disk,
            $mimeType,
            $sha256,
            $fileSize,
            $generateEmbeddings
        ): array {
            $report = AnnualReport::create([
                'bank_id' => $bank->id,
                'report_key' => 'upload-'.Str::lower(Str::random(10)),
                'source_type' => $user->isAdmin()
                    ? AnnualReport::SOURCE_ADMIN_UPLOADED
                    : AnnualReport::SOURCE_USER_UPLOADED,
                'uploaded_by' => $user->id,
                'title' => $title,
                'financial_year_label' => $fyLabel,
                'period_start' => $validated['period_start'] ?? null,
                'period_end' => $validated['period_end'] ?? null,
                'publication_date' => $validated['publication_date'] ?? null,
                'currency_code' => ! empty($validated['currency_code'])
                    ? strtoupper((string) $validated['currency_code'])
                    : $bank->currency_code,
                'unit_scale' => $validated['unit_scale'] ?? 'unknown',
                'reporting_basis' => $validated['reporting_basis'] ?? 'unknown',
                'audit_status' => 'pending_review',
                'description' => $validated['description'] ?? null,
                'original_filename' => $originalFilename,
                'stored_filename' => $storedFilename,
                'storage_disk' => $disk,
                'mime_type' => $mimeType,
                'sha256' => $sha256,
                'file_size_bytes' => $fileSize,
                'uploaded_at' => now(),
                'page_count' => 0,
                'extraction_status' => 'queued',
                'verification_status' => 'pending_review',
            ]);

            $job = IngestionJob::create([
                'annual_report_id' => $report->id,
                'job_type' => 'full_pipeline',
                'status' => 'queued',
                'attempts' => 0,
                'progress_percent' => 0,
                'metadata_json' => [
                    'generate_embeddings' => $generateEmbeddings,
                    'source_type' => $report->source_type,
                ],
            ]);

            return [$report, $job];
        });

        ProcessAnnualReport::dispatch($report->id, $job->id, $generateEmbeddings);

        return response()->json([
            'report' => new AnnualReportResource($report->load('bank')),
            'job' => $job,
        ], 202);
    }
}
