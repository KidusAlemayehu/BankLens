<?php

namespace App\Providers;

use App\Auth\ApiTokenGuard;
use App\Models\AnnualReport;
use App\Models\Bank;
use App\Models\FinancialMetric;
use App\Policies\AnnualReportPolicy;
use App\Policies\BankPolicy;
use App\Policies\FinancialMetricPolicy;
use App\Services\Rag\Contracts\EmbeddingProvider;
use App\Services\Rag\Contracts\GenerationProvider;
use App\Services\Rag\Providers\Gemini\GeminiEmbeddingProvider;
use App\Services\Rag\Providers\Gemini\GeminiGenerationProvider;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Gate;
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
        Gate::policy(Bank::class, BankPolicy::class);
        Gate::policy(AnnualReport::class, AnnualReportPolicy::class);
        Gate::policy(FinancialMetric::class, FinancialMetricPolicy::class);

        Auth::extend('api-token', function ($app) {
            $guard = new ApiTokenGuard($app['request']);
            $app->refresh('request', $guard, 'setRequest');

            return $guard;
        });

        RateLimiter::for('chat', function (Request $request) {
            return Limit::perMinute(20)->by($request->ip());
        });

        RateLimiter::for('login', function (Request $request) {
            // Per account and address stops guessing one password; per address stops trying many accounts.
            $email = mb_strtolower(trim((string) $request->string('email')));

            return [
                Limit::perMinute(5)->by('login:'.$email.'|'.$request->ip()),
                Limit::perMinute(20)->by('login:'.$request->ip()),
            ];
        });

        RateLimiter::for('ingestion', function (Request $request) {
            return Limit::perMinute(10)->by($request->ip());
        });

        RateLimiter::for('upload', function (Request $request) {
            $key = $request->user()?->id ? 'user:'.$request->user()->id : $request->ip();

            return Limit::perMinute(15)->by((string) $key);
        });
    }
}
