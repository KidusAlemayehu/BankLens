<?php

namespace App\Services\Rag;

class QuestionClassifier
{
    private const NUMERICAL_KEYWORDS = [
        'total assets', 'assets', 'deposits', 'loans', 'advances', 'net profit', 'profit after tax',
        'profit before tax', 'interest income', 'operating income', 'operating expenses', 'equity',
        'liabilities', 'roa', 'roe', 'loan-to-deposit', 'loan to deposit', 'ldr', 'cost-to-income',
        'cost to income', 'highest', 'lowest', 'compare', 'comparison', 'growth', 'yoy', 'change',
        'increase', 'decrease', 'ratio', 'how much', 'trend',
    ];

    private const NARRATIVE_KEYWORDS = [
        'risk', 'management', 'commentary', 'strategy', 'liquidity', 'governance', 'outlook',
        'digital', 'explain', 'discuss', 'discussion', 'policy', 'credit risk', 'operational risk',
        'market risk', 'capital adequacy', 'challenges', 'initiatives', 'audit', 'auditor',
        'dividend', 'sustainability', 'what did', 'why did',
    ];

    /**
     * Classify a user question as numerical, narrative, or mixed.
     *
     * @return array{intent: string, has_numerical: bool, has_narrative: bool}
     */
    public function classify(string $question): array
    {
        $lower = mb_strtolower($question);

        $hasNumerical = $this->matchesAny($lower, self::NUMERICAL_KEYWORDS);
        $hasNarrative = $this->matchesAny($lower, self::NARRATIVE_KEYWORDS);

        $intent = match (true) {
            $hasNumerical && $hasNarrative => 'mixed',
            $hasNumerical => 'numerical',
            default => 'narrative',
        };

        return [
            'intent' => $intent,
            'has_numerical' => $hasNumerical,
            'has_narrative' => $hasNarrative,
        ];
    }

    /**
     * @param  array<int, string>  $keywords
     */
    private function matchesAny(string $haystack, array $keywords): bool
    {
        foreach ($keywords as $keyword) {
            if (str_contains($haystack, $keyword)) {
                return true;
            }
        }

        return false;
    }
}
