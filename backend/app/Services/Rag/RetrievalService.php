<?php

namespace App\Services\Rag;

use App\Models\AnnualReport;
use App\Models\User;
use App\Services\Rag\Contracts\EmbeddingProvider;
use App\Services\Rag\Exceptions\RagProviderException;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class RetrievalService
{
    private const STOP_WORDS = [
        'the', 'and', 'for', 'was', 'were', 'are', 'did', 'how', 'why', 'who', 'has', 'had', 'its', 'not', 'any', 'all', 'can',
        'what', 'which', 'when', 'where', 'about', 'their', 'from', 'with', 'have', 'that', 'this', 'does', 'between', 'into',
    ];

    private const MAX_TERMS = 12;

    public function __construct(
        private readonly EmbeddingProvider $embeddingProvider,
    ) {}

    /** Dampens the lead of first place when two rankings are merged; 60 is the usual value. */
    private const RANK_CONSTANT = 60;

    /**
     * Merge vector and keyword rankings. Keyword search always runs, because reports without embeddings
     * are invisible to vector search.
     *
     * @param  array{bank_slug?: string|null, financial_year_label?: string|null, annual_report_id?: int|null, viewer?: User|null}  $filters
     * @return Collection<int, array<string, mixed>>
     */
    public function retrieve(string $question, array $filters = [], int $limit = 6): Collection
    {
        $rankings = [$this->searchLexical($question, $filters, $limit)];

        try {
            $dimensions = $this->embeddingProvider->dimensions();
            $queryVector = $this->embeddingProvider->embed($question, $dimensions);
            array_unshift($rankings, $this->searchByVector($queryVector, $this->embeddingProvider->modelName(), $dimensions, $filters, $limit));
        } catch (RagProviderException) {
            // Without embeddings the keyword ranking stands alone.
        }

        $scores = [];
        $rows = [];
        foreach ($rankings as $ranking) {
            foreach ($ranking->values() as $rank => $row) {
                $rows[$row['id']] ??= $row;
                $scores[$row['id']] = ($scores[$row['id']] ?? 0) + 1 / (self::RANK_CONSTANT + $rank + 1);
            }
        }
        arsort($scores);

        return collect(array_keys($scores))->take($limit)->map(fn (int $id): array => $rows[$id])->values();
    }

    /**
     * @param  array<int, float>  $queryVector
     * @param  array{bank_slug?: string|null, financial_year_label?: string|null, annual_report_id?: int|null, viewer?: User|null}  $filters
     * @return Collection<int, array<string, mixed>>
     */
    public function searchByVector(
        array $queryVector,
        string $model,
        int $dimensions,
        array $filters,
        int $limit
    ): Collection {
        $vectorLiteral = '['.implode(',', array_map(static fn (float $v): string => sprintf('%.8F', $v), $queryVector)).']';

        $query = DB::table('document_chunks as dc')
            ->join('annual_reports as ar', 'ar.id', '=', 'dc.annual_report_id')
            ->join('banks as b', 'b.id', '=', 'dc.bank_id')
            ->whereNotNull('dc.embedding')
            ->where('dc.embedding_model', $model)
            ->where('dc.embedding_dimension', $dimensions)
            ->select([
                'dc.id',
                'dc.annual_report_id',
                'dc.page_number',
                'dc.section_title',
                'dc.chunk_type',
                'dc.content',
                'dc.financial_year_label',
                'ar.report_key',
                'ar.title as report_title',
                'ar.currency_code',
                'ar.reporting_basis',
                'b.slug as bank_slug',
                'b.name as bank_name',
                DB::raw("1 - (dc.embedding <=> '{$vectorLiteral}'::vector) AS similarity_score"),
            ])
            ->orderByRaw("dc.embedding <=> '{$vectorLiteral}'::vector")
            ->limit($limit);

        $this->applyMetadataFilters($query, $filters);

        return collect($query->get())->map(fn ($row): array => (array) $row);
    }

    /**
     * Keyword retrieval, ranked by the database over every match: first by how many different terms a chunk
     * contains, then by how often they occur.
     *
     * @param  array{bank_slug?: string|null, financial_year_label?: string|null, annual_report_id?: int|null, viewer?: User|null}  $filters
     * @return Collection<int, array<string, mixed>>
     */
    public function searchLexical(string $question, array $filters = [], int $limit = 6): Collection
    {
        $terms = collect(preg_split('/\W+/u', mb_strtolower($question)) ?: [])
            ->filter(fn (string $t): bool => mb_strlen($t) >= 3)
            ->reject(fn (string $t): bool => in_array($t, self::STOP_WORDS, true))
            ->unique()
            ->take(self::MAX_TERMS)
            ->values()
            ->all();

        if ($terms === []) {
            return collect();
        }

        $contains = 'strpos(lowered.body, ?) > 0';
        $distinct = implode(' + ', array_fill(0, count($terms), "CASE WHEN {$contains} THEN 1 ELSE 0 END"));
        $occurrences = implode(' + ', array_fill(0, count($terms), "(LENGTH(lowered.body) - LENGTH(REPLACE(lowered.body, ?, ''))) / LENGTH(?)"));

        $query = DB::table('document_chunks as dc')
            ->join('annual_reports as ar', 'ar.id', '=', 'dc.annual_report_id')
            ->join('banks as b', 'b.id', '=', 'dc.bank_id')
            // OFFSET 0 makes PostgreSQL lower-case each chunk once instead of once per term, about 4x faster.
            ->crossJoin(DB::raw('LATERAL (SELECT LOWER(dc.content) AS body OFFSET 0) AS lowered'))
            ->select([
                'dc.id',
                'dc.annual_report_id',
                'dc.page_number',
                'dc.section_title',
                'dc.chunk_type',
                'dc.content',
                'dc.financial_year_label',
                'ar.report_key',
                'ar.title as report_title',
                'ar.currency_code',
                'ar.reporting_basis',
                'b.slug as bank_slug',
                'b.name as bank_name',
            ])
            ->selectRaw("({$distinct})::float / ? as similarity_score", [...$terms, count($terms)])
            ->where(function ($q) use ($terms, $contains): void {
                foreach ($terms as $term) {
                    $q->orWhereRaw($contains, [$term]);
                }
            })
            ->orderByDesc('similarity_score')
            ->orderByRaw("({$occurrences}) DESC", collect($terms)->flatMap(fn (string $t): array => [$t, $t])->all())
            ->orderBy('dc.id')
            ->limit($limit);

        $this->applyMetadataFilters($query, $filters);

        return $query->get()->map(fn ($row): array => (array) $row);
    }

    /**
     * @param  Builder  $query
     * @param  array<string, mixed>  $filters
     */
    private function applyMetadataFilters($query, array $filters): void
    {
        $query->whereIn('ar.id', AnnualReport::query()->visibleTo($filters['viewer'] ?? null)
            ->where('annual_reports.verification_status', '!=', 'rejected')
            ->where(fn ($q) => $q->where('annual_reports.source_type', AnnualReport::SOURCE_SEEDED)->orWhereNotNull('annual_reports.indexed_at'))
            ->select('annual_reports.id'));

        if (! empty($filters['annual_report_id'])) {
            $query->where('dc.annual_report_id', (int) $filters['annual_report_id']);
        }
        if (! empty($filters['financial_year_label'])) {
            $query->where('dc.financial_year_label', $filters['financial_year_label']);
        }
        if (! empty($filters['bank_slug'])) {
            $query->where('b.slug', $filters['bank_slug']);
        }
    }
}
