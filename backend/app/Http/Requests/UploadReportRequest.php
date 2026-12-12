<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UploadReportRequest extends FormRequest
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
        $maxKb = (int) ceil(((int) config('banklens.max_upload_bytes', 50 * 1024 * 1024)) / 1024);

        return [
            'file' => ['required', 'file', 'mimetypes:application/pdf,application/x-pdf', "max:{$maxKb}"],
            'bank_id' => ['required', 'integer', 'exists:banks,id'],
            'title' => ['nullable', 'string', 'min:3', 'max:255'],
            'financial_year_label' => ['nullable', 'string', 'max:32'],
            'period_start' => ['nullable', 'date'],
            'period_end' => ['nullable', 'date', 'after_or_equal:period_start'],
            'publication_date' => ['nullable', 'date'],
            'currency_code' => ['nullable', 'string', 'size:3', 'alpha'],
            'unit_scale' => ['nullable', Rule::in(['units', 'thousands', 'millions', 'billions', 'unknown'])],
            'reporting_basis' => ['nullable', Rule::in(['consolidated', 'bank_only', 'unknown'])],
            'description' => ['nullable', 'string', 'max:2000'],
            'generate_embeddings' => ['nullable', 'boolean'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'file.mimetypes' => 'The file must be a PDF document.',
        ];
    }
}
