<?php

namespace App\Auth;

use App\Models\ApiToken;
use Illuminate\Auth\GuardHelpers;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Contracts\Auth\Guard;
use Illuminate\Http\Request;

class ApiTokenGuard implements Guard
{
    use GuardHelpers;

    private ?string $lastTokenHash = null;

    public function __construct(
        private Request $request,
    ) {}

    public function setRequest(Request $request): self
    {
        $this->request = $request;
        $this->user = null;
        $this->lastTokenHash = null;

        return $this;
    }

    public function user(): ?Authenticatable
    {
        $activeRequest = app('request');
        $bearer = $activeRequest->bearerToken();

        if (! is_string($bearer) || $bearer === '') {
            $this->user = null;
            $this->lastTokenHash = null;

            return null;
        }

        $hash = hash('sha256', $bearer);
        if ($this->user !== null && $this->lastTokenHash === $hash) {
            return $this->user;
        }

        $record = ApiToken::with('user')
            ->where('token_hash', $hash)
            ->where(function ($q): void {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
            })
            ->first();

        if ($record === null || $record->user === null) {
            $this->user = null;
            $this->lastTokenHash = null;

            return null;
        }

        $record->forceFill(['last_used_at' => now()])->saveQuietly();
        $this->lastTokenHash = $hash;
        $this->user = $record->user;

        return $this->user;
    }

    public function validate(array $credentials = []): bool
    {
        return false;
    }
}
