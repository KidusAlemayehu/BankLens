<?php

namespace App\Services\Rag\Providers\Gemini;

use App\Services\Rag\Exceptions\RagProviderException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class GeminiHttpClient
{
    /**
     * Execute a POST request to Gemini REST API with bounded retries, exponential backoff, and jitter.
     *
     * @param  array<string, mixed>  $payload
     * @return array{data: array<string, mixed>, latency_ms: int}
     */
    public function post(string $path, array $payload): array
    {
        $apiKey = (string) config('gemini.api_key', '');
        if ($apiKey === '' || $apiKey === 'your_gemini_api_key_here') {
            throw new RagProviderException(
                'Gemini API key is not configured on the server.',
                statusCode: 401,
                authError: true,
            );
        }

        $baseUrl = (string) config('gemini.base_url');
        $timeout = (int) config('gemini.timeout_seconds', 30);
        $maxRetries = max(0, (int) config('gemini.max_retries', 3));
        $url = $baseUrl . '/' . ltrim($path, '/');

        $attempt = 0;
        while (true) {
            $attempt++;
            $startedAt = hrtime(true);

            try {
                $response = Http::timeout($timeout)
                    ->acceptJson()
                    ->withHeaders([
                        'x-goog-api-key' => $apiKey,
                    ])
                    ->post($url, $payload);

                $latencyMs = (int) round((hrtime(true) - $startedAt) / 1_000_000);

                if ($response->successful()) {
                    $json = $response->json();
                    if (! is_array($json)) {
                        throw new RagProviderException('Gemini returned non-JSON response.', $response->status());
                    }

                    return [
                        'data' => $json,
                        'latency_ms' => $latencyMs,
                    ];
                }

                $exception = $this->mapErrorResponse($response);

                Log::warning('Gemini API request failed', [
                    'path' => $path,
                    'status' => $response->status(),
                    'attempt' => $attempt,
                    'latency_ms' => $latencyMs,
                    'transient' => $exception->transient,
                    'quota_exceeded' => $exception->quotaExceeded,
                ]);

                if (! $exception->transient || $attempt > $maxRetries) {
                    throw $exception;
                }

                $this->sleepBackoff($attempt, $exception->retryAfterSeconds);
            } catch (ConnectionException $e) {
                $latencyMs = (int) round((hrtime(true) - $startedAt) / 1_000_000);
                Log::warning('Gemini API connection error', [
                    'path' => $path,
                    'attempt' => $attempt,
                    'latency_ms' => $latencyMs,
                ]);

                if ($attempt > $maxRetries) {
                    throw new RagProviderException(
                        'Gemini API connection failed after retries.',
                        statusCode: 504,
                        transient: true,
                        previous: $e,
                    );
                }

                $this->sleepBackoff($attempt, null);
            }
        }
    }

    private function mapErrorResponse(Response $response): RagProviderException
    {
        $status = $response->status();
        $message = (string) ($response->json('error.message') ?? $response->reason() ?? 'Gemini API error');
        $retryAfter = $response->header('Retry-After');
        $retryAfterSec = is_numeric($retryAfter) ? max(1, (int) $retryAfter) : null;

        if ($status === 401 || $status === 403) {
            return new RagProviderException(
                "Gemini authentication/permission error ({$status}): {$message}",
                statusCode: $status,
                authError: true,
            );
        }

        if ($status === 400 || $status === 404 || $status === 422) {
            return new RagProviderException(
                "Gemini request validation error ({$status}): {$message}",
                statusCode: $status,
            );
        }

        if ($status === 429) {
            return new RagProviderException(
                "Gemini rate limit or quota exceeded (429): {$message}",
                statusCode: 429,
                transient: true,
                quotaExceeded: true,
                retryAfterSeconds: $retryAfterSec,
            );
        }

        $isTransient = $status >= 500 || $status === 408;

        return new RagProviderException(
            "Gemini API error ({$status}): {$message}",
            statusCode: $status,
            transient: $isTransient,
            retryAfterSeconds: $retryAfterSec,
        );
    }

    private function sleepBackoff(int $attempt, ?int $retryAfterSeconds): void
    {
        if (app()->environment('testing')) {
            return;
        }

        if ($retryAfterSeconds !== null) {
            sleep(min($retryAfterSeconds, 30));
            return;
        }

        $baseMs = (int) (500 * (2 ** ($attempt - 1)));
        $jitterMs = random_int(50, 350);
        usleep(($baseMs + $jitterMs) * 1000);
    }
}
