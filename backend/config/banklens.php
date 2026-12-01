<?php

return [
    'data_root' => env('BANKLENS_DATA_ROOT', base_path('../data')),
    'extractor_python' => env('EXTRACTOR_PYTHON', '/opt/extractor-venv/bin/python'),
    'extractor_script' => env('EXTRACTOR_SCRIPT', base_path('../extractor/cli.py')),
    'max_upload_bytes' => (int) env('BANKLENS_MAX_UPLOAD_BYTES', 50 * 1024 * 1024),
    'uploads' => [
        'disk' => env('BANKLENS_UPLOADS_DISK', 'reports_private'),
        'allowed_mime_types' => ['application/pdf', 'application/x-pdf'],
    ],
    'extraction_timeout_seconds' => (int) env('BANKLENS_EXTRACTION_TIMEOUT', 300),
    'rag' => [
        'top_k' => (int) env('RAG_TOP_K', 6),
        'max_context_chars' => (int) env('RAG_MAX_CONTEXT_CHARS', 9000),
        'chunk_target_chars' => (int) env('RAG_CHUNK_TARGET_CHARS', 1200),
        'chunk_overlap_chars' => (int) env('RAG_CHUNK_OVERLAP_CHARS', 150),
    ],
];
