<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MetricEvidence extends Model
{
    use HasFactory;

    protected $table = 'metric_evidence';

    protected $fillable = [
        'financial_metric_id',
        'annual_report_id',
        'page_number',
        'table_name',
        'original_label',
        'raw_value_text',
        'extraction_method',
        'notes',
    ];

    protected $casts = [
        'page_number' => 'integer',
    ];

    public function financialMetric(): BelongsTo
    {
        return $this->belongsTo(FinancialMetric::class);
    }

    public function annualReport(): BelongsTo
    {
        return $this->belongsTo(AnnualReport::class);
    }
}
