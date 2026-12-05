<?php

namespace App\Policies;

use App\Models\AnnualReport;
use App\Models\User;

class AnnualReportPolicy
{
    public function view(?User $user, AnnualReport $report): bool
    {
        if ($report->isPublic()) {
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

    /**
     * Uploaders may correct or re-run their own report until it is verified; after that only reviewers may.
     */
    public function confirmMetadata(User $user, AnnualReport $report): bool
    {
        if ($user->canVerifyMetrics()) {
            return true;
        }

        return (int) $report->uploaded_by === (int) $user->id
            && $report->verification_status !== 'verified'
            && $report->published_at === null;
    }

    public function ingest(User $user, AnnualReport $report): bool
    {
        return $user->canUploadReports() && $this->confirmMetadata($user, $report);
    }

    /**
     * Unreviewed candidate figures and pipeline details.
     */
    public function viewInternals(User $user, AnnualReport $report): bool
    {
        return $user->canVerifyMetrics() || (int) $report->uploaded_by === (int) $user->id;
    }

    public function publish(User $user, AnnualReport $report): bool
    {
        return $user->canVerifyMetrics();
    }
}
