<?php

namespace App\Policies;

use App\Models\AnnualReport;
use App\Models\User;

class AnnualReportPolicy
{
    public function view(?User $user, AnnualReport $report): bool
    {
        if ($report->source_type === AnnualReport::SOURCE_SEEDED) {
            return true;
        }

        // Uploaded reports are accessible to their uploader, reviewers/admins,
        // or publicly once verified/indexed for corpus exploration.
        if ($report->verification_status === 'verified' && $report->indexed_at !== null) {
            return true;
        }

        if ($user === null) {
            return false;
        }

        return $user->canVerifyMetrics() || (int) $report->uploaded_by === (int) $user->id;
    }

    public function upload(User $user): bool
    {
        return $user->canUploadReports();
    }

    public function confirmMetadata(User $user, AnnualReport $report): bool
    {
        return $user->canVerifyMetrics() || (int) $report->uploaded_by === (int) $user->id;
    }
}
