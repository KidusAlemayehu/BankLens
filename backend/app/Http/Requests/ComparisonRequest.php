<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ComparisonRequest extends FormRequest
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
            'banks' => ['required', 'string', 'max:255'],
            'metrics' => ['nullable', 'string', 'max:500'],
            'years' => ['nullable', 'string', 'max:255'],
        ];
    }
}
