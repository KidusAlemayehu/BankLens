<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DocumentChunk extends Model
{
    use HasFactory;

    protected $fillable = [
        'bank_id',
        'annual_report_id',
        'financial_year_label',
        'page_number',
        'section_title',
        'chunk_index',
        'chunk_type',
        'content',
        'content_hash',
        'embedding_model',
        'embedding_dimension',
        'metadata_json',
        'embedding',
    ];

    protected $casts = [
        'page_number' => 'integer',
        'chunk_index' => 'integer',
        'embedding_dimension' => 'integer',
        'metadata_json' => 'array',
    ];

    public function bank(): BelongsTo
    {
        return $this->belongsTo(Bank::class);
    }

    public function annualReport(): BelongsTo
    {
        return $this->belongsTo(AnnualReport::class);
    }
}
