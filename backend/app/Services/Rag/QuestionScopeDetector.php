<?php

namespace App\Services\Rag;

use App\Models\AnnualReport;
use App\Models\Bank;
use App\Models\User;

/**
 * Works out which single bank and year a question is about. Returns null when it names none or several,
 * so comparisons are never narrowed to the first name found.
 */
class QuestionScopeDetector
{
    private const GENERIC = ['bank', 'banks', 'banking', 'the', 'of', 'and', 'plc', 'ltd', 'limited', 'company', 'share', 'group', 'holdings', 'inc', 's', 'c', 'sc'];

    /** Words that also appear in ordinary questions ("accounting standard"), so they cannot name a bank alone. */
    private const WEAK = ['standard', 'commercial', 'international', 'national', 'development', 'first', 'united', 'general', 'global', 'cooperative'];

    public function bankSlug(string $question): ?string
    {
        $asked = $this->tokens($question);
        $names = Bank::query()->get(['slug', 'name', 'short_name'])
            ->mapWithKeys(fn (Bank $bank): array => [$bank->slug => $this->tokens($bank->name.' '.$bank->short_name)]);

        $named = [];
        foreach ($names as $slug => $tokens) {
            $matched = array_values(array_intersect($tokens, $asked));
            if ($matched === [] || (count($matched) === 1 && in_array($matched[0], self::WEAK, true))) {
                continue;
            }

            // "Kenya" alone fits several banks; "Co-op ... Kenya" fits only one.
            $fitsAnother = $names->except([$slug])->contains(fn (array $other): bool => array_diff($matched, $other) === []);
            if (! $fitsAnother) {
                $named[] = $slug;
            }
        }

        return count($named) === 1 ? $named[0] : null;
    }

    public function yearLabel(string $question, ?string $bankSlug = null, ?User $viewer = null): ?string
    {
        preg_match_all('/\b20\d{2}(?:\/\d{2})?\b/', $question, $matches);
        $years = array_values(array_unique($matches[0]));
        if (count($years) !== 1) {
            return null;
        }

        $known = AnnualReport::query()->visibleTo($viewer)
            ->where('financial_year_label', $years[0])
            ->when($bankSlug !== null, fn ($q) => $q->whereHas('bank', fn ($b) => $b->where('slug', $bankSlug)))
            ->exists();

        return $known ? $years[0] : null;
    }

    /**
     * @return array<int, string>
     */
    private function tokens(string $text): array
    {
        $text = preg_replace('/\bco-?op(?:erative|bank)?\b/u', 'cooperative', mb_strtolower($text)) ?? '';

        return array_values(array_unique(array_diff(preg_split('/[^\p{L}\p{N}]+/u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: [], self::GENERIC)));
    }
}
