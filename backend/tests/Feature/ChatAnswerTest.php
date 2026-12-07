<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\BuildsCorpus;
use Tests\TestCase;

class ChatAnswerTest extends TestCase
{
    use BuildsCorpus, RefreshDatabase;

    /** Three banks, three years, 14 figures each: the same 126 as the seeded corpus. */
    private function seedLikeCorpus(): void
    {
        foreach (['alpha', 'beta', 'gamma'] as $slug) {
            $bank = $this->makeBank($slug, ucfirst($slug));
            foreach (['2022', '2023', '2024'] as $year) {
                $report = $this->makePublishedReport($bank, "{$slug}-{$year}", ['financial_year_label' => $year]);
                foreach (['total_assets', ...array_map(fn (int $i) => "other_{$i}", range(1, 13))] as $code) {
                    $this->makeMetric($report, $code, '1', 'verified', ['period_end' => "{$year}-12-31"]);
                }
            }
        }
    }

    /** @return array<int, array<string, mixed>> */
    private function factsSentFor(string $question): array
    {
        $this->fakeAi();
        $this->postJson('/api/v1/chat', ['question' => $question])->assertOk();
        preg_match('/\(Authoritative\):\n(\[.*?\n\])/s', (string) end($this->prompts), $match);

        return json_decode($match[1], true);
    }

    public function test_a_named_figure_is_sent_for_every_bank_and_year(): void
    {
        $this->seedLikeCorpus();
        $facts = $this->factsSentFor('Which bank had the highest total assets?');

        $this->assertCount(9, $facts);
        $this->assertSame(['total_assets'], array_values(array_unique(array_column($facts, 'metric_code'))));
        $this->assertStringNotContainsString('older verified facts', (string) end($this->prompts));
    }

    public function test_when_facts_must_be_cut_the_newest_stay_and_the_model_is_told(): void
    {
        $this->seedLikeCorpus();
        $facts = $this->factsSentFor('Which bank had the highest growth?');

        $this->assertCount(40, $facts);
        $this->assertSame(['2024'], array_values(array_unique(array_column($facts, 'financial_year_label'))));
        $this->assertStringContainsString('86 older verified facts are not listed', (string) end($this->prompts));
    }
}
