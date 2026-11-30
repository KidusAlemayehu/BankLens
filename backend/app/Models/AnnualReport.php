<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AnnualReport extends Model
{
    use HasFactory;

    protected $fillable = [
        'bank_id',
        'report_key',
        'title',
        'financial_year_label',
        'period_start',
        'period_end',
        'currency_code',
        'unit_scale',
        'reporting_basis',
        'audit_status',
        'auditor_name',
        'source_url',
        'local_path',
        'sha256',
        'file_size_bytes',
        'downloaded_at',
        'page_count',
        'extraction_status',
        'verification_status',
    ];

    protected $casts = [
        'period_start' => 'date',
        'period_end' => 'date',
        'downloaded_at' => 'datetime',
        'file_size_bytes' => 'integer',
        'page_count' => 'integer',
    ];

    public function bank(): BelongsTo
    {
        return $this->belongsTo(Bank::class);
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
        return $this->hasMany(IngestionJob::class);
    }
}
