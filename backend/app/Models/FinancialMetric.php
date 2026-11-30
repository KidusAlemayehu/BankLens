<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class FinancialMetric extends Model
{
    use HasFactory;

    protected $fillable = [
        'bank_id',
        'annual_report_id',
        'metric_definition_id',
        'period_start',
        'period_end',
        'financial_year_label',
        'value_numeric',
        'currency_code',
        'unit_scale',
        'reporting_basis',
        'value_type',
        'figure_nature',
        'verification_status',
        'verified_at',
        'notes',
    ];

    protected $casts = [
        'period_start' => 'date',
        'period_end' => 'date',
        'value_numeric' => 'decimal:4',
        'verified_at' => 'datetime',
    ];

    public function bank(): BelongsTo
    {
        return $this->belongsTo(Bank::class);
    }

    public function annualReport(): BelongsTo
    {
        return $this->belongsTo(AnnualReport::class);
    }

    public function metricDefinition(): BelongsTo
    {
        return $this->belongsTo(MetricDefinition::class);
    }

    public function evidence(): HasMany
    {
        return $this->hasMany(MetricEvidence::class);
    }
}
