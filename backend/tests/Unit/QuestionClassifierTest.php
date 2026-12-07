<?php

namespace Tests\Unit;

use App\Services\Rag\QuestionClassifier;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class QuestionClassifierTest extends TestCase
{
    /** @return array<int, array{string, array<int, string>}> */
    public static function questions(): array
    {
        return [
            ['Which bank had the highest total assets?', ['total_assets']],
            ['Compare return on assets and net profit', ['roa_pct', 'net_profit']],
            ['How did the loan-to-deposit ratio change?', ['loan_to_deposit_ratio_pct']],
            ['What was profit before tax?', ['profit_before_tax']],
            ['Explain the broad strategy', []],
        ];
    }

    /** @param array<int, string> $codes */
    #[DataProvider('questions')]
    public function test_it_finds_the_figures_a_question_names(string $question, array $codes): void
    {
        $this->assertSame($codes, (new QuestionClassifier)->metricCodes($question));
    }
}
