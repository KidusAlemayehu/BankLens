<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ChatMessage extends Model
{
    use HasFactory;

    protected $fillable = [
        'chat_conversation_id',
        'role',
        'content',
        'intent',
        'citations_json',
        'calculations_json',
        'metadata_json',
    ];

    protected $casts = [
        'citations_json' => 'array',
        'calculations_json' => 'array',
        'metadata_json' => 'array',
    ];

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(ChatConversation::class, 'chat_conversation_id');
    }
}
