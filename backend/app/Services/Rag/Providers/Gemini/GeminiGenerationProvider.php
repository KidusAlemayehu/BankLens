<?php

namespace App\Services\Rag\Providers\Gemini;

use App\Services\Rag\Contracts\GenerationProvider;
use App\Services\Rag\Data\GenerationResult;
use App\Services\Rag\Exceptions\RagProviderException;
use Illuminate\Support\Facades\Log;

class GeminiGenerationProvider implements GenerationProvider
{
    public function __construct(
        private readonly GeminiHttpClient $client,
    ) {}

    public function modelName(): string
    {
        return (string) config('gemini.generation_model', 'gemini-3.5-flash-lite');
    }

    public function generate(string $systemPrompt, string $userPrompt, array $options = []): GenerationResult
    {
        $model = $this->modelName();
        $temperature = $options['temperature'] ?? 0.1;
        $maxOutputTokens = $options['max_output_tokens'] ?? 1024;

        $result = $this->client->post("models/{$model}:generateContent", [
            'systemInstruction' => [
                'parts' => [
                    ['text' => $systemPrompt],
                ],
            ],
            'contents' => [
                [
                    'role' => 'user',
                    'parts' => [
                        ['text' => $userPrompt],
                    ],
                ],
            ],
            'generationConfig' => [
                'temperature' => $temperature,
                'maxOutputTokens' => $maxOutputTokens,
            ],
        ]);

        $data = $result['data'];
        $parts = $data['candidates'][0]['content']['parts'] ?? [];
        $text = collect($parts)
            ->pluck('text')
            ->filter(fn ($v) => is_string($v) && $v !== '')
            ->implode("\n");

        if ($text === '') {
            throw new RagProviderException('Gemini generateContent returned empty candidate text.');
        }

        $usage = $data['usageMetadata'] ?? [];
        $promptTokens = isset($usage['promptTokenCount']) ? (int) $usage['promptTokenCount'] : null;
        $outputTokens = isset($usage['candidatesTokenCount']) ? (int) $usage['candidatesTokenCount'] : null;

        Log::info('Gemini generation completed', [
            'model' => $model,
            'latency_ms' => $result['latency_ms'],
            'prompt_tokens' => $promptTokens,
            'output_tokens' => $outputTokens,
        ]);

        return new GenerationResult(
            text: trim($text),
            model: $model,
            promptTokens: $promptTokens,
            outputTokens: $outputTokens,
            latencyMs: $result['latency_ms'],
        );
    }
}
