<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreBankRequest extends FormRequest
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
            'name' => ['required', 'string', 'min:3', 'max:180'],
            'short_name' => ['nullable', 'string', 'min:2', 'max:64'],
            'country' => ['required', 'string', 'min:2', 'max:64'],
            'currency_code' => ['required', 'string', 'size:3', 'alpha'],
            'fiscal_year_end_month' => ['nullable', 'integer', 'between:1,12'],
            'fiscal_year_end_day' => ['nullable', 'integer', 'between:1,31'],
            'website_url' => ['nullable', 'url', 'max:255'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
