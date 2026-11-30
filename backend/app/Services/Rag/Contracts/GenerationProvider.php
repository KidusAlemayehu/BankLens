<?php

namespace App\Services\Rag\Contracts;

use App\Services\Rag\Data\GenerationResult;

interface GenerationProvider
{
    /**
     * Generate grounded text from a system instruction and user prompt.
     *
     * @param  array<string, mixed>  $options
     */
    public function generate(string $systemPrompt, string $userPrompt, array $options = []): GenerationResult;

    public function modelName(): string;
}
