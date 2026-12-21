<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\BankController;
use App\Http\Controllers\Api\V1\ChatController;
use App\Http\Controllers\Api\V1\ComparisonController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\IngestionController;
use App\Http\Controllers\Api\V1\MetricController;
use App\Http\Controllers\Api\V1\MetricVerificationController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\ReportUploadController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/health', HealthController::class);

    // Lightweight Bearer token authentication for upload, bank registration, and verification workflows
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::middleware('auth:api')->group(function (): void {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);

        Route::post('/banks', [BankController::class, 'store']);
        Route::post('/reports/upload', [ReportUploadController::class, 'store'])->middleware('throttle:upload');
        Route::patch('/reports/{report}/metadata', [ReportController::class, 'updateMetadata']);
        Route::patch('/reports/{report}/verify', [MetricVerificationController::class, 'verifyReport']);
        Route::post('/reports/{report}/agent-propose', [MetricVerificationController::class, 'proposeWithAgent']);
        Route::post('/reports/{report}/publish', [ReportController::class, 'publish']);
        Route::delete('/reports/{report}/publish', [ReportController::class, 'unpublish']);
        Route::post('/ingestion/reports', [IngestionController::class, 'store'])->middleware('throttle:ingestion');
        Route::get('/ingestion/jobs/{job}', [IngestionController::class, 'show']);
        Route::patch('/financial-metrics/{metric}/verify', [MetricVerificationController::class, 'verifyMetric']);
    });

    Route::get('/dashboard/overview', [DashboardController::class, 'overview']);

    Route::get('/banks', [BankController::class, 'index']);
    Route::get('/banks/{bank}', [BankController::class, 'show']);
    Route::get('/banks/{bank}/financials', [BankController::class, 'financials']);
    Route::get('/banks/{bank}/reports', [BankController::class, 'reports']);

    Route::get('/comparisons', [ComparisonController::class, 'index']);
    Route::get('/metrics', [MetricController::class, 'index']);

    Route::get('/reports', [ReportController::class, 'index']);
    Route::get('/reports/{report}', [ReportController::class, 'show']);
    Route::get('/reports/{report}/pages/{page}', [ReportController::class, 'page'])->whereNumber('page');
    Route::get('/reports/{report}/search', [ReportController::class, 'search']);
    Route::get('/reports/{report}/pdf', [ReportController::class, 'pdf']);
    Route::get('/reports/{report}/metrics', [ReportController::class, 'metrics']);
    Route::get('/reports/{report}/jobs', [ReportController::class, 'jobs']);

    Route::post('/chat', [ChatController::class, 'store'])->middleware('throttle:chat');
    Route::get('/chat/conversations', [ChatController::class, 'conversations']);
    Route::get('/chat/conversations/{conversation}', [ChatController::class, 'showConversation'])->whereNumber('conversation');
});
