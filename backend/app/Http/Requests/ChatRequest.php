<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ChatRequest extends FormRequest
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
            'question' => ['required', 'string', 'min:3', 'max:1500'],
            'conversation_id' => ['nullable', 'integer', 'exists:chat_conversations,id'],
            'bank_slug' => ['nullable', 'string', 'max:64', 'exists:banks,slug'],
            'financial_year_label' => ['nullable', 'string', 'max:32'],
        ];
    }
}
