<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MetricDefinition extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'name',
        'category',
        'unit_type',
        'formula_description',
        'definition_notes',
        'is_derived',
        'higher_is_better',
        'display_order',
    ];

    protected $casts = [
        'is_derived' => 'boolean',
        'higher_is_better' => 'boolean',
        'display_order' => 'integer',
    ];

    public function financialMetrics(): HasMany
    {
        return $this->hasMany(FinancialMetric::class);
    }
}
