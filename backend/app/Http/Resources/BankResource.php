<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BankResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'name' => $this->name,
            'short_name' => $this->short_name,
            'country' => $this->country,
            'currency_code' => $this->currency_code,
            'fiscal_year_end_month' => $this->fiscal_year_end_month,
            'fiscal_year_end_day' => $this->fiscal_year_end_day,
            'website_url' => $this->website_url,
            'notes' => $this->notes,
            'annual_reports_count' => $this->whenCounted('annualReports'),
            'annual_reports' => AnnualReportResource::collection($this->whenLoaded('annualReports')),
        ];
    }
}
