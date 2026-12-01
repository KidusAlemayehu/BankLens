<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class VerifyMetricRequest extends FormRequest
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
            'verification_status' => ['required', Rule::in(['verified', 'rejected', 'needs_clarification', 'pending_review'])],
            'value_numeric' => ['sometimes', 'numeric'],
            'currency_code' => ['sometimes', 'nullable', 'string', 'size:3', 'alpha'],
            'unit_scale' => ['sometimes', Rule::in(['units', 'thousands', 'millions', 'billions', 'percentage'])],
            'reporting_basis' => ['sometimes', Rule::in(['consolidated', 'bank_only', 'unknown'])],
            'notes' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ];
    }
}
