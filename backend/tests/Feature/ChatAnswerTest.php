<?php

namespace Tests\Feature;

use App\Services\Rag\QuestionScopeDetector;
use App\Services\Rag\RetrievalService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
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

    public function test_an_uncited_answer_shows_no_sources_and_says_so(): void
    {
        $report = $this->makePublishedReport($this->makeBank(), 'public');
        foreach (range(1, 4) as $page) {
            $this->makeChunk($report, $page, 'strategy outlook', true);
        }

        $this->fakeAi('An answer without tags.');
        $this->postJson('/api/v1/chat', ['question' => 'Explain the strategy outlook'])
            ->assertJsonCount(0, 'message.citations')->assertJsonPath('message.metadata.uncited', true);

        $this->fakeAi('A grouped answer [SRC-2, SRC-99].');
        $this->postJson('/api/v1/chat', ['question' => 'Explain the strategy outlook'])
            ->assertJsonCount(1, 'message.citations')->assertJsonPath('message.metadata.uncited', false)
            ->assertJsonPath('message.content', 'A grouped answer [SRC-2].');
    }

    public function test_exact_matches_are_found_in_reports_without_embeddings(): void
    {
        $this->fakeAi();
        $bank = $this->makeBank();
        $embedded = $this->makePublishedReport($bank, 'embedded');
        foreach (range(1, 10) as $page) {
            $this->makeChunk($embedded, $page, 'unrelated text', true);
        }
        $this->makeChunk($this->makePublishedReport($bank, 'plain'), 7, 'zanzibar expansion programme');

        $keys = app(RetrievalService::class)->retrieve('zanzibar expansion programme')->pluck('report_key');
        $this->assertContains('plain', $keys);
        $this->assertContains('embedded', $keys);
        $this->assertCount(6, $keys);
    }

    public function test_keyword_search_ranks_every_match_not_an_arbitrary_sample(): void
    {
        $this->fakeAi();
        $report = $this->makePublishedReport($this->makeBank(), 'public');
        foreach (range(1, 80) as $page) {
            $this->makeChunk($report, $page, 'risk risk risk risk');
        }
        $this->makeChunk($report, 98, 'liquidity coverage and risk');
        $this->makeChunk($report, 99, 'Liquidity coverage risk, liquidity coverage');

        $pages = app(RetrievalService::class)->searchLexical('What is the liquidity coverage risk?')->pluck('page_number');
        $this->assertSame([99, 98, 1], $pages->take(3)->all());
    }

    /** @return array<string, array{string, string|null, string|null}> */
    public static function scopes(): array
    {
        return [
            'known bank' => ['What was Zemen strategy in 2022/23?', 'zemen-bank', '2022/23'],
            'newly registered bank' => ['What was Dashen Bank strategy?', 'dashen-bank', null],
            'two banks' => ['Compare Zemen Bank and Coopbank Oromia', null, null],
            'shared word' => ['Which bank in Kenya grew most?', null, null],
            'shared words together' => ['How did Co-op Bank Kenya do in 2024?', 'coopbank-kenya', '2024'],
            'full legal name' => ['The Co-operative Bank of Kenya Limited results', 'coopbank-kenya', null],
            'other Kenyan bank' => ['Standard Chartered Kenya strategy', 'standard-chartered', null],
            'ordinary word' => ['Which accounting standard applies?', null, null],
            'range of years' => ['Zemen from 2021/22 to 2022/23', 'zemen-bank', null],
            'year the bank does not use' => ['Zemen strategy in 2024', 'zemen-bank', null],
        ];
    }

    #[DataProvider('scopes')]
    public function test_bank_and_year_come_from_the_database(string $question, ?string $bank, ?string $year): void
    {
        $zemen = $this->makeBank();
        $kenya = $this->makeBank('coopbank-kenya', 'The Co-operative Bank of Kenya Limited', 'Co-op Bank Kenya');
        $this->makeBank('coopbank-oromia', 'Cooperative Bank of Oromia S.C.', 'Coopbank Oromia');
        $this->makeBank('standard-chartered', 'Standard Chartered Bank Kenya Limited', 'Stanchart Kenya');
        $this->makeBank('dashen-bank', 'Dashen Bank S.C.');
        $this->makePublishedReport($zemen, 'z1', ['financial_year_label' => '2021/22']);
        $this->makePublishedReport($zemen, 'z2', ['financial_year_label' => '2022/23']);
        $this->makePublishedReport($kenya, 'k', ['financial_year_label' => '2024']);

        $detector = app(QuestionScopeDetector::class);
        $slug = $detector->bankSlug($question);
        $this->assertSame([$bank, $year], [$slug, $detector->yearLabel($question, $slug)]);
    }
}
