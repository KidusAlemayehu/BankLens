<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    /**
     * RefreshDatabase wipes whatever it connects to, so refuse anything but a dedicated test database.
     * This also catches a cached config, which would ignore the values in phpunit.xml.
     */
    public function createApplication()
    {
        $app = parent::createApplication();

        $connection = (string) $app['config']->get('database.default');
        $database = (string) $app['config']->get("database.connections.{$connection}.database");
        if ($connection !== 'pgsql' || ! str_ends_with($database, '_test')) {
            throw new RuntimeException("Refusing to run tests against {$connection}:{$database}.");
        }

        return $app;
    }

    /**
     * Pad a short, readable vector to the dimension of the pgvector column.
     *
     * @param  array<int, float>  $values
     * @return array<int, float>
     */
    protected static function vector(array $values): array
    {
        return array_pad($values, (int) config('gemini.embedding_dimensions', 768), 0.0);
    }
}
