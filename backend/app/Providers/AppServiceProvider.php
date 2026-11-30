<?php

namespace App\Providers;

use App\Services\Rag\Contracts\EmbeddingProvider;
use App\Services\Rag\Contracts\GenerationProvider;
use App\Services\Rag\Providers\Gemini\GeminiEmbeddingProvider;
use App\Services\Rag\Providers\Gemini\GeminiGenerationProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(EmbeddingProvider::class, GeminiEmbeddingProvider::class);
        $this->app->bind(GenerationProvider::class, GeminiGenerationProvider::class);
    }

    public function boot(): void
    {
        RateLimiter::for('chat', function (Request $request) {
            return Limit::perMinute(20)->by($request->ip());
        });

        RateLimiter::for('ingestion', function (Request $request) {
            return Limit::perMinute(10)->by($request->ip());
        });
    }
}
