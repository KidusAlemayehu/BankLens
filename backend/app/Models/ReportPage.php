<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ReportPage extends Model
{
    use HasFactory;

    protected $fillable = [
        'annual_report_id',
        'page_number',
        'text_content',
        'tables_json',
        'extraction_method',
        'char_count',
        'warnings_json',
    ];

    protected $casts = [
        'page_number' => 'integer',
        'char_count' => 'integer',
        'tables_json' => 'array',
        'warnings_json' => 'array',
    ];

    public function annualReport(): BelongsTo
    {
        return $this->belongsTo(AnnualReport::class);
    }
}
