<?php

namespace Tests\Unit;

use App\Services\Rag\CitationValidator;
use PHPUnit\Framework\TestCase;

class CitationValidatorTest extends TestCase
{
    public function test_removing_a_bad_citation_keeps_markdown_intact(): void
    {
        $answer = "# Title\n\n- one [SRC-9]\n- two [SRC-1]\n    - nested [SRC-1, SRC-9]\n\n| a  | b |\n|---|---|\n\nEnd [SRC-9].";

        $this->assertSame(
            "# Title\n\n- one\n- two [SRC-1]\n    - nested [SRC-1]\n\n| a  | b |\n|---|---|\n\nEnd.",
            (new CitationValidator)->sanitizeAnswer($answer, ['SRC-9'])
        );
    }

    public function test_grouped_citations_are_checked_one_by_one(): void
    {
        $result = (new CitationValidator)->validate('Growth [SRC-1, SRC-9].', ['SRC-1' => ['source_id' => 'SRC-1']]);

        $this->assertSame([['source_id' => 'SRC-1']], $result['citations']);
        $this->assertSame(['SRC-9'], $result['rejected_ids']);
    }
}
