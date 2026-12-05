<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AnnualReport extends Model
{
    use HasFactory;

    public const SOURCE_SEEDED = 'seeded';

    public const SOURCE_USER_UPLOADED = 'user_uploaded';

    public const SOURCE_ADMIN_UPLOADED = 'admin_uploaded';

    public const SOURCE_EXTERNAL_IMPORT = 'external_import';

    protected $fillable = [
        'bank_id',
        'report_key',
        'source_type',
        'uploaded_by',
        'title',
        'financial_year_label',
        'period_start',
        'period_end',
        'publication_date',
        'currency_code',
        'unit_scale',
        'reporting_basis',
        'audit_status',
        'auditor_name',
        'description',
        'source_url',
        'local_path',
        'original_filename',
        'stored_filename',
        'storage_disk',
        'mime_type',
        'sha256',
        'file_size_bytes',
        'downloaded_at',
        'uploaded_at',
        'page_count',
        'extraction_status',
        'verification_status',
        'indexed_at',
        'published_at',
        'published_by',
    ];

    protected $casts = [
        'period_start' => 'date',
        'period_end' => 'date',
        'publication_date' => 'date',
        'downloaded_at' => 'datetime',
        'uploaded_at' => 'datetime',
        'indexed_at' => 'datetime',
        'published_at' => 'datetime',
        'file_size_bytes' => 'integer',
        'page_count' => 'integer',
    ];

    /**
     * The single definition of what a guest may see. Every query that can reach a guest must use this
     * scope or scopeVisibleTo(); isPublic() is the same rule for a loaded model.
     */
    public function scopePublic(Builder $query): void
    {
        $query->where('annual_reports.verification_status', '!=', 'rejected')
            ->where(function (Builder $q): void {
                $q->where('annual_reports.source_type', self::SOURCE_SEEDED)
                    ->orWhere(function (Builder $published): void {
                        $published->whereNotNull('annual_reports.published_at')
                            ->where('annual_reports.verification_status', 'verified');
                    });
            });
    }

    public function scopeVisibleTo(Builder $query, ?User $user): void
    {
        if ($user?->canVerifyMetrics()) {
            return;
        }

        $query->where(function (Builder $q) use ($user): void {
            $q->where(fn (Builder $public) => $public->public());
            if ($user !== null) {
                $q->orWhere('annual_reports.uploaded_by', $user->id);
            }
        });
    }

    public function isPublic(): bool
    {
        if ($this->verification_status === 'rejected') {
            return false;
        }

        return $this->source_type === self::SOURCE_SEEDED
            || ($this->published_at !== null && $this->verification_status === 'verified');
    }

    public function bank(): BelongsTo
    {
        return $this->belongsTo(Bank::class);
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function pages(): HasMany
    {
        return $this->hasMany(ReportPage::class);
    }

    public function financialMetrics(): HasMany
    {
        return $this->hasMany(FinancialMetric::class);
    }

    public function documentChunks(): HasMany
    {
        return $this->hasMany(DocumentChunk::class);
    }

    public function ingestionJobs(): HasMany
    {
        return $this->hasMany(IngestionJob::class)->orderByDesc('id');
    }
}
