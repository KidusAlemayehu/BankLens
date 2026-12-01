<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;
use Throwable;

class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $dbOk = false;
        $pgvectorOk = false;
        $redisOk = false;

        try {
            DB::select('SELECT 1');
            $dbOk = true;

            if (DB::getDriverName() === 'pgsql') {
                $ext = DB::selectOne("SELECT extname FROM pg_extension WHERE extname = 'vector'");
                $pgvectorOk = $ext !== null;
            }
        } catch (Throwable) {
            $dbOk = false;
        }

        try {
            $pong = Redis::connection()->ping();
            $redisOk = $pong === true || strtoupper((string) $pong) === 'PONG' || str_contains(strtoupper((string) $pong), 'PONG');
        } catch (Throwable) {
            $redisOk = false;
        }

        $geminiConfigured = ! empty(config('gemini.api_key'))
            && config('gemini.api_key') !== 'your_gemini_api_key_here';

        $allCoreOk = $dbOk && ($redisOk || app()->environment('testing'));

        return response()->json([
            'status' => $allCoreOk ? 'ok' : 'degraded',
            'service' => 'banklens-api',
            'php_version' => PHP_VERSION,
            'laravel_version' => app()->version(),
            'checks' => [
                'database' => $dbOk,
                'pgvector' => $pgvectorOk,
                'redis' => $redisOk,
                'gemini_configured' => $geminiConfigured,
            ],
        ], $allCoreOk ? 200 : 503);
    }
}
