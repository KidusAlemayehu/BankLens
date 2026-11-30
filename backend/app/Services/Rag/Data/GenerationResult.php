<?php

namespace App\Services\Rag\Data;

readonly class GenerationResult
{
    public function __construct(
        public string $text,
        public string $model,
        public ?int $promptTokens = null,
        public ?int $outputTokens = null,
        public int $latencyMs = 0,
    ) {}
}
