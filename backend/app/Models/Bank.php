<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Bank extends Model
{
    use HasFactory;

    protected $fillable = [
        'slug',
        'name',
        'short_name',
        'country',
        'currency_code',
        'fiscal_year_end_month',
        'fiscal_year_end_day',
        'website_url',
        'notes',
    ];

    protected $casts = [
        'fiscal_year_end_month' => 'integer',
        'fiscal_year_end_day' => 'integer',
    ];

    public function annualReports(): HasMany
    {
        return $this->hasMany(AnnualReport::class);
    }

    public function financialMetrics(): HasMany
    {
        return $this->hasMany(FinancialMetric::class);
    }

    public function documentChunks(): HasMany
    {
        return $this->hasMany(DocumentChunk::class);
    }
}
