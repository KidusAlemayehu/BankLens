<?php

namespace Tests\Feature;

use App\Services\Rag\Exceptions\RagProviderException;
use App\Services\Rag\Providers\Gemini\GeminiEmbeddingProvider;
use App\Services\Rag\Providers\Gemini\GeminiGenerationProvider;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GeminiAdapterTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config([
            'gemini.api_key' => 'test-fake-key-never-real',
            'gemini.embedding_model' => 'gemini-embedding-001',
            'gemini.embedding_dimensions' => 4,
            'gemini.generation_model' => 'gemini-3.5-flash-lite',
            'gemini.max_retries' => 2,
        ]);
    }

    public function test_embedding_provider_parses_single_and_batch_vectors(): void
    {
        Http::fake([
            '*/models/gemini-embedding-001:embedContent' => Http::response([
                'embedding' => ['values' => [0.1, 0.2, 0.3, 0.4]],
            ], 200),
            '*/models/gemini-embedding-001:batchEmbedContents' => Http::response([
                'embeddings' => [
                    ['values' => [0.1, 0.2, 0.3, 0.4]],
                    ['values' => [0.5, 0.6, 0.7, 0.8]],
                ],
            ], 200),
        ]);

        /** @var GeminiEmbeddingProvider $provider */
        $provider = app(GeminiEmbeddingProvider::class);

        $single = $provider->embed('Total assets', 4);
        $this->assertSame([0.1, 0.2, 0.3, 0.4], $single);

        $batch = $provider->embedBatch(['chunk 1', 'chunk 2'], 4);
        $this->assertCount(2, $batch);
        $this->assertSame([0.5, 0.6, 0.7, 0.8], $batch[1]);
    }

    public function test_generation_provider_retries_on_429_and_succeeds(): void
    {
        Http::fakeSequence()
            ->push(['error' => ['message' => 'Rate limit exceeded']], 429, ['Retry-After' => '1'])
            ->push([
                'candidates' => [
                    ['content' => ['parts' => [['text' => 'Grounded answer [SRC-1].']]]],
                ],
                'usageMetadata' => [
                    'promptTokenCount' => 120,
                    'candidatesTokenCount' => 12,
                ],
            ], 200);

        /** @var GeminiGenerationProvider $provider */
        $provider = app(GeminiGenerationProvider::class);
        $result = $provider->generate('System prompt', 'User prompt');

        $this->assertSame('Grounded answer [SRC-1].', $result->text);
        $this->assertSame(120, $result->promptTokens);
        $this->assertSame(12, $result->outputTokens);
    }

    public function test_auth_error_401_fails_immediately_without_retries(): void
    {
        Http::fake([
            '*' => Http::response(['error' => ['message' => 'API key invalid']], 401),
        ]);

        /** @var GeminiGenerationProvider $provider */
        $provider = app(GeminiGenerationProvider::class);

        try {
            $provider->generate('System', 'User');
            $this->fail('Expected RagProviderException for 401 error.');
        } catch (RagProviderException $e) {
            $this->assertSame(401, $e->statusCode);
            $this->assertTrue($e->authError);
            $this->assertFalse($e->transient);
            Http::assertSentCount(1);
        }
    }
}
