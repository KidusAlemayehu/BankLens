<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class HealthEndpointTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_returns_expected_structure(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'status',
                'service',
                'php_version',
                'laravel_version',
                'checks' => [
                    'database',
                    'pgvector',
                    'redis',
                    'gemini_configured',
                ],
            ])
            ->assertJsonPath('service', 'banklens-api')
            ->assertJsonPath('checks.database', true);
    }
}
