<?php

namespace App\Services\Rag;

class CitationValidator
{
    /**
     * Extract [SRC-N] IDs referenced in generated text and resolve ONLY those present in trusted evidenceMap.
     *
     * @param  array<string, array<string, mixed>>  $evidenceMap
     * @return array{citations: array<int, array<string, mixed>>, rejected_ids: array<int, string>}
     */
    public function validate(string $answerText, array $evidenceMap): array
    {
        preg_match_all('/\[(SRC-\d+)\]/', $answerText, $matches);
        $mentionedIds = array_values(array_unique($matches[1] ?? []));

        $validated = [];
        $rejected = [];

        foreach ($mentionedIds as $sourceId) {
            if (! isset($evidenceMap[$sourceId])) {
                $rejected[] = $sourceId;

                continue;
            }
            $validated[] = $evidenceMap[$sourceId];
        }

        return [
            'citations' => $validated,
            'rejected_ids' => $rejected,
        ];
    }

    /**
     * Strip unvalidated [SRC-N] tags so untrusted/hallucinated source IDs never leak into responses.
     *
     * @param  array<int, string>  $rejectedIds
     */
    public function sanitizeAnswer(string $answerText, array $rejectedIds): string
    {
        if ($rejectedIds === []) {
            return $answerText;
        }

        $clean = $answerText;
        foreach ($rejectedIds as $badId) {
            $clean = str_replace("[{$badId}]", '', $clean);
        }

        return trim(preg_replace('/\s{2,}/', ' ', $clean) ?? $clean);
    }
}
