<?php

namespace App\Models;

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
    ];

    protected $casts = [
        'period_start' => 'date',
        'period_end' => 'date',
        'publication_date' => 'date',
        'downloaded_at' => 'datetime',
        'uploaded_at' => 'datetime',
        'indexed_at' => 'datetime',
        'file_size_bytes' => 'integer',
        'page_count' => 'integer',
    ];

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
