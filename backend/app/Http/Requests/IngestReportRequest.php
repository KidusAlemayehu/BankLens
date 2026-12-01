<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class IngestReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'annual_report_id' => ['required', 'integer', 'exists:annual_reports,id'],
            'generate_embeddings' => ['nullable', 'boolean'],
        ];
    }
}
