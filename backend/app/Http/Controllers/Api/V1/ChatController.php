<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ChatRequest;
use App\Models\ChatConversation;
use App\Services\Rag\RagService;
use Illuminate\Http\JsonResponse;

class ChatController extends Controller
{
    public function __construct(
        private readonly RagService $ragService,
    ) {}

    public function store(ChatRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $result = $this->ragService->answerQuestion($validated['question'], [
            'conversation_id' => $validated['conversation_id'] ?? null,
            'bank_slug' => $validated['bank_slug'] ?? null,
            'financial_year_label' => $validated['financial_year_label'] ?? null,
        ]);

        return response()->json($result, 200);
    }

    public function conversations(): JsonResponse
    {
        $conversations = ChatConversation::withCount('messages')
            ->orderByDesc('updated_at')
            ->paginate(20);

        return response()->json($conversations);
    }

    public function showConversation(ChatConversation $conversation): JsonResponse
    {
        $conversation->load('messages');

        return response()->json([
            'id' => $conversation->id,
            'title' => $conversation->title,
            'bank_filter' => $conversation->bank_filter,
            'year_filter' => $conversation->year_filter,
            'created_at' => $conversation->created_at?->toIso8601String(),
            'messages' => $conversation->messages->map(fn ($m) => [
                'id' => $m->id,
                'role' => $m->role,
                'content' => $m->content,
                'intent' => $m->intent,
                'citations' => $m->citations_json ?? [],
                'calculations' => $m->calculations_json ?? [],
                'metadata' => $m->metadata_json ?? [],
                'created_at' => $m->created_at?->toIso8601String(),
            ])->values()->all(),
        ]);
    }
}
