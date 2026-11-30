<?php

namespace App\Services\Rag\Contracts;

interface EmbeddingProvider
{
    /**
     * Generate a vector embedding for a single text input.
     *
     * @return array<int, float>
     */
    public function embed(string $text, ?int $dimensions = null): array;

    /**
     * Generate vector embeddings for multiple texts in order.
     *
     * @param  array<int, string>  $texts
     * @return array<int, array<int, float>>
     */
    public function embedBatch(array $texts, ?int $dimensions = null): array;

    public function modelName(): string;

    public function dimensions(): int;
}
