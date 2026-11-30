<?php

namespace App\Services\Rag\Providers\Gemini;

use App\Services\Rag\Contracts\EmbeddingProvider;
use App\Services\Rag\Exceptions\RagProviderException;

class GeminiEmbeddingProvider implements EmbeddingProvider
{
    public function __construct(
        private readonly GeminiHttpClient $client,
    ) {}

    public function modelName(): string
    {
        return (string) config('gemini.embedding_model', 'gemini-embedding-001');
    }

    public function dimensions(): int
    {
        return (int) config('gemini.embedding_dimensions', 768);
    }

    public function embed(string $text, ?int $dimensions = null): array
    {
        $model = $this->modelName();
        $dims = $dimensions ?? $this->dimensions();

        $result = $this->client->post("models/{$model}:embedContent", [
            'model' => "models/{$model}",
            'content' => [
                'parts' => [
                    ['text' => $text],
                ],
            ],
            'outputDimensionality' => $dims,
        ]);

        $values = $result['data']['embedding']['values'] ?? null;
        if (! is_array($values) || $values === []) {
            throw new RagProviderException('Gemini embedContent response did not include embedding values.');
        }

        return array_map('floatval', $values);
    }

    public function embedBatch(array $texts, ?int $dimensions = null): array
    {
        if ($texts === []) {
            return [];
        }

        $model = $this->modelName();
        $dims = $dimensions ?? $this->dimensions();

        $requests = array_map(fn (string $text): array => [
            'model' => "models/{$model}",
            'content' => [
                'parts' => [
                    ['text' => $text],
                ],
            ],
            'outputDimensionality' => $dims,
        ], array_values($texts));

        $result = $this->client->post("models/{$model}:batchEmbedContents", [
            'requests' => $requests,
        ]);

        $embeddings = $result['data']['embeddings'] ?? null;
        if (! is_array($embeddings) || count($embeddings) !== count($texts)) {
            throw new RagProviderException('Gemini batchEmbedContents response count mismatch.');
        }

        return array_map(
            static fn (array $item): array => array_map('floatval', $item['values'] ?? []),
            $embeddings
        );
    }
}
