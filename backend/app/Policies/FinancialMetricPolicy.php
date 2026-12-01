<?php

namespace App\Policies;

use App\Models\FinancialMetric;
use App\Models\User;

class FinancialMetricPolicy
{
    public function verify(User $user, FinancialMetric $metric): bool
    {
        return $user->canVerifyMetrics();
    }
}
