<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\ChatRequest;
use App\Models\ChatConversation;
use App\Services\Rag\RagService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ChatController extends Controller
{
    private const TOKEN_HEADER = 'X-Chat-Token';

    private const TOKEN_LENGTH = 40;

    public function __construct(
        private readonly RagService $ragService,
    ) {}

    public function store(ChatRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $token = $this->chatToken($request);

        $conversation = isset($validated['conversation_id'])
            ? $this->findOwned($token, (int) $validated['conversation_id'])
            : null;

        $token ??= Str::random(self::TOKEN_LENGTH);

        $result = $this->ragService->answerQuestion($validated['question'], [
            'conversation' => $conversation,
            'token_hash' => $this->hash($token),
            'bank_slug' => $validated['bank_slug'] ?? null,
            'financial_year_label' => $validated['financial_year_label'] ?? null,
        ], $request->user('api'));

        return response()->json([...$result, 'chat_token' => $token], 200);
    }

    public function conversations(Request $request): JsonResponse
    {
        $token = $this->chatToken($request);

        $conversations = ChatConversation::withCount('messages')
            ->when(
                $token !== null,
                fn ($q) => $q->where('token_hash', $this->hash((string) $token)),
                fn ($q) => $q->whereRaw('1 = 0'),
            )
            ->orderByDesc('updated_at')
            ->paginate(20);

        return response()->json($conversations);
    }

    public function showConversation(Request $request, int $conversation): JsonResponse
    {
        $conversation = $this->findOwned($this->chatToken($request), $conversation);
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

    /**
     * Missing and not-owned both give 404, so IDs cannot be probed.
     */
    private function findOwned(?string $token, int $id): ChatConversation
    {
        abort_if($token === null, 404);

        return ChatConversation::where('token_hash', $this->hash($token))->findOrFail($id);
    }

    private function chatToken(Request $request): ?string
    {
        $token = $request->header(self::TOKEN_HEADER);

        return is_string($token) && preg_match('/^[A-Za-z0-9]{'.self::TOKEN_LENGTH.'}$/D', $token) === 1 ? $token : null;
    }

    private function hash(string $token): string
    {
        return hash('sha256', $token);
    }
}
