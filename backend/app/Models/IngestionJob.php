<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class IngestionJob extends Model
{
    use HasFactory;

    protected $fillable = [
        'annual_report_id',
        'job_type',
        'status',
        'attempts',
        'progress_percent',
        'error_message',
        'started_at',
        'completed_at',
        'metadata_json',
    ];

    protected $casts = [
        'attempts' => 'integer',
        'progress_percent' => 'integer',
        'started_at' => 'datetime',
        'completed_at' => 'datetime',
        'metadata_json' => 'array',
    ];

    public function annualReport(): BelongsTo
    {
        return $this->belongsTo(AnnualReport::class);
    }
}
