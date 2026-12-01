<?php

use App\Http\Controllers\Api\V1\BankController;
use App\Http\Controllers\Api\V1\ChatController;
use App\Http\Controllers\Api\V1\ComparisonController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\IngestionController;
use App\Http\Controllers\Api\V1\MetricController;
use App\Http\Controllers\Api\V1\ReportController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function (): void {
    Route::get('/health', HealthController::class);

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

    Route::post('/chat', [ChatController::class, 'store'])->middleware('throttle:chat');
    Route::get('/chat/conversations', [ChatController::class, 'conversations']);
    Route::get('/chat/conversations/{conversation}', [ChatController::class, 'showConversation']);

    Route::post('/ingestion/reports', [IngestionController::class, 'store'])->middleware('throttle:ingestion');
    Route::get('/ingestion/jobs/{job}', [IngestionController::class, 'show']);
});
