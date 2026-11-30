<?php

return [
    'api_key' => env('GEMINI_API_KEY', ''),
    'base_url' => rtrim((string) env('GEMINI_API_BASE_URL', 'https://generativelanguage.googleapis.com/v1beta'), '/'),
    'embedding_model' => env('GEMINI_EMBEDDING_MODEL', 'gemini-embedding-001'),
    'embedding_dimensions' => (int) env('GEMINI_EMBEDDING_DIMENSIONS', 768),
    'generation_model' => env('GEMINI_GENERATION_MODEL', 'gemini-3.5-flash-lite'),
    'timeout_seconds' => (int) env('GEMINI_TIMEOUT_SECONDS', 30),
    'max_retries' => (int) env('GEMINI_MAX_RETRIES', 3),
];
