<?php

namespace App\Services\Rag;

class CitationValidator
{
    /** Models write both [SRC-1] and [SRC-1, SRC-2]. */
    private const TAG = '\[SRC-\d+(?:\s*,\s*SRC-\d+)*\]';

    /**
     * Extract [SRC-N] IDs referenced in generated text and resolve ONLY those present in trusted evidenceMap.
     *
     * @param  array<string, array<string, mixed>>  $evidenceMap
     * @return array{citations: array<int, array<string, mixed>>, rejected_ids: array<int, string>}
     */
    public function validate(string $answerText, array $evidenceMap): array
    {
        preg_match_all('/'.self::TAG.'/', $answerText, $tags);
        preg_match_all('/SRC-\d+/', implode(' ', $tags[0]), $matches);
        $mentionedIds = array_values(array_unique($matches[0]));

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

        // Remove only the tag and the spaces before it; line breaks are Markdown structure.
        return trim(preg_replace_callback('/[ \t]*('.self::TAG.')/', function (array $match) use ($rejectedIds): string {
            preg_match_all('/SRC-\d+/', $match[1], $ids);
            $kept = array_values(array_diff($ids[0], $rejectedIds));

            return match (count($kept)) {
                0 => '',
                count($ids[0]) => $match[0],
                default => ' ['.implode(', ', $kept).']',
            };
        }, $answerText) ?? $answerText);
    }
}
