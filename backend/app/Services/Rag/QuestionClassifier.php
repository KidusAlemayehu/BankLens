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
     * Longer phrases come first and are removed once matched, so "return on assets" is not read as "assets".
     */
    private const METRIC_PHRASES = [
        'return on assets' => 'roa_pct', 'roa' => 'roa_pct',
        'return on equity' => 'roe_pct', 'roe' => 'roe_pct',
        'loan[- ]to[- ]deposit' => 'loan_to_deposit_ratio_pct', 'ldr' => 'loan_to_deposit_ratio_pct',
        'cost[- ]to[- ]income' => 'cost_to_income_ratio_pct', 'cir' => 'cost_to_income_ratio_pct',
        'profit before (?:income )?tax(?:ation)?' => 'profit_before_tax',
        'interest income' => 'interest_income',
        'operating income' => 'operating_income',
        'operating (?:expenses?|costs?)' => 'operating_expenses',
        '(?:net )?profit(?:s|ability)?(?: after (?:income )?tax(?:ation)?)?' => 'net_profit',
        '(?:total )?assets' => 'total_assets',
        '(?:total )?liabilities' => 'total_liabilities',
        '(?:total |shareholders.? )?equity' => 'total_equity',
        '(?:customer |total )?deposits' => 'total_deposits',
        '(?:loans?|advances)' => 'loans_and_advances',
    ];

    /**
     * Figures the question names. Empty means it names none, not that none are relevant.
     *
     * @return array<int, string>
     */
    public function metricCodes(string $question): array
    {
        $rest = mb_strtolower($question);
        $codes = [];
        foreach (self::METRIC_PHRASES as $phrase => $code) {
            $rest = preg_replace("/\\b{$phrase}\\b/u", ' ', $rest, -1, $count) ?? $rest;
            if ($count > 0) {
                $codes[] = $code;
            }
        }

        return array_values(array_unique($codes));
    }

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
