<?php

namespace App\Services\Rag\Exceptions;

use RuntimeException;
use Throwable;

class RagProviderException extends RuntimeException
{
    public function __construct(
        string $message,
        public readonly int $statusCode = 0,
        public readonly bool $transient = false,
        public readonly bool $quotaExceeded = false,
        public readonly bool $authError = false,
        public readonly ?int $retryAfterSeconds = null,
        ?Throwable $previous = null,
    ) {
        parent::__construct($message, $statusCode, $previous);
    }
}
