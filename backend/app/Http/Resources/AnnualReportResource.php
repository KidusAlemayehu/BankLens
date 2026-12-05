<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AnnualReportResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'bank_id' => $this->bank_id,
            'bank' => $this->whenLoaded('bank', fn () => [
                'id' => $this->bank->id,
                'slug' => $this->bank->slug,
                'name' => $this->bank->name,
                'short_name' => $this->bank->short_name,
                'country' => $this->bank->country,
                'currency_code' => $this->bank->currency_code,
            ]),
            'report_key' => $this->report_key,
            'source_type' => $this->source_type ?? 'seeded',
            'uploaded_by' => $this->uploaded_by,
            'uploader' => $this->whenLoaded('uploader', fn () => $this->uploader ? [
                'id' => $this->uploader->id,
                'name' => $this->uploader->name,
                'role' => $this->uploader->role,
            ] : null),
            'title' => $this->title,
            'financial_year_label' => $this->financial_year_label,
            'period_start' => $this->period_start?->format('Y-m-d'),
            'period_end' => $this->period_end?->format('Y-m-d'),
            'publication_date' => $this->publication_date?->format('Y-m-d'),
            'currency_code' => $this->currency_code,
            'unit_scale' => $this->unit_scale,
            'reporting_basis' => $this->reporting_basis,
            'audit_status' => $this->audit_status,
            'auditor_name' => $this->auditor_name,
            'description' => $this->description,
            'source_url' => $this->source_url,
            'original_filename' => $this->original_filename,
            'mime_type' => $this->mime_type,
            'sha256' => $this->sha256,
            'file_size_bytes' => $this->file_size_bytes,
            'downloaded_at' => $this->downloaded_at?->toIso8601String(),
            'uploaded_at' => $this->uploaded_at?->toIso8601String(),
            'indexed_at' => $this->indexed_at?->toIso8601String(),
            'published_at' => $this->published_at?->toIso8601String(),
            'is_public' => $this->isPublic(),
            'page_count' => $this->page_count,
            'extraction_status' => $this->extraction_status,
            'verification_status' => $this->verification_status,
            'pages_count' => $this->whenCounted('pages'),
            'chunks_count' => $this->whenCounted('documentChunks'),
            'metrics_count' => $this->whenCounted('financialMetrics'),
        ];
    }
}
