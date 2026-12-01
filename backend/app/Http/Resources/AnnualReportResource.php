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
            'title' => $this->title,
            'financial_year_label' => $this->financial_year_label,
            'period_start' => $this->period_start?->format('Y-m-d'),
            'period_end' => $this->period_end?->format('Y-m-d'),
            'currency_code' => $this->currency_code,
            'unit_scale' => $this->unit_scale,
            'reporting_basis' => $this->reporting_basis,
            'audit_status' => $this->audit_status,
            'auditor_name' => $this->auditor_name,
            'source_url' => $this->source_url,
            'sha256' => $this->sha256,
            'file_size_bytes' => $this->file_size_bytes,
            'downloaded_at' => $this->downloaded_at?->toIso8601String(),
            'page_count' => $this->page_count,
            'extraction_status' => $this->extraction_status,
            'verification_status' => $this->verification_status,
            'pages_count' => $this->whenCounted('pages'),
            'chunks_count' => $this->whenCounted('documentChunks'),
            'metrics_count' => $this->whenCounted('financialMetrics'),
        ];
    }
}
