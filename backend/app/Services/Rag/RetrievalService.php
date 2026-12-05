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
    public function __construct(
        private readonly EmbeddingProvider $embeddingProvider,
    ) {}

    /**
     * Retrieve top-k relevant document chunks using pgvector cosine distance (with lexical fallback if embeddings unavailable).
     *
     * @param  array{bank_slug?: string|null, financial_year_label?: string|null, annual_report_id?: int|null, viewer?: User|null}  $filters
     * @return Collection<int, array<string, mixed>>
     */
    public function retrieve(string $question, array $filters = [], int $limit = 6): Collection
    {
        $model = $this->embeddingProvider->modelName();
        $dimensions = $this->embeddingProvider->dimensions();

        try {
            $queryVector = $this->embeddingProvider->embed($question, $dimensions);
            $vectorResults = $this->searchByVector($queryVector, $model, $dimensions, $filters, $limit);
            if ($vectorResults->isNotEmpty()) {
                return $vectorResults;
            }
        } catch (RagProviderException) {
            // Fall back cleanly to PostgreSQL/lexical keyword retrieval when Gemini embeddings are not configured or rate-limited.
        }

        return $this->searchLexical($question, $filters, $limit);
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
     * Lexical retrieval over indexed document_chunks (or report_pages if chunks are not yet created).
     *
     * @param  array{bank_slug?: string|null, financial_year_label?: string|null, annual_report_id?: int|null, viewer?: User|null}  $filters
     * @return Collection<int, array<string, mixed>>
     */
    public function searchLexical(string $question, array $filters = [], int $limit = 6): Collection
    {
        $terms = collect(preg_split('/\W+/u', mb_strtolower($question)) ?: [])
            ->filter(fn (string $t): bool => mb_strlen($t) >= 3)
            ->reject(fn (string $t): bool => in_array($t, ['what', 'which', 'when', 'where', 'about', 'their', 'from', 'with', 'have', 'that', 'this', 'does'], true))
            ->unique()
            ->values();

        $query = DB::table('document_chunks as dc')
            ->join('annual_reports as ar', 'ar.id', '=', 'dc.annual_report_id')
            ->join('banks as b', 'b.id', '=', 'dc.bank_id')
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
            ]);

        $this->applyMetadataFilters($query, $filters);

        if ($terms->isNotEmpty()) {
            $query->where(function ($q) use ($terms): void {
                foreach ($terms->take(8) as $term) {
                    $q->orWhereRaw('LOWER(dc.content) LIKE ?', ['%'.$term.'%']);
                }
            });
        }

        $candidates = collect($query->limit(60)->get());

        return $candidates
            ->map(function ($row) use ($terms): array {
                $lower = mb_strtolower((string) $row->content);
                $hits = 0;
                foreach ($terms as $term) {
                    $hits += substr_count($lower, $term);
                }

                return [
                    ...(array) $row,
                    'similarity_score' => $terms->isEmpty() ? 0.1 : round($hits / max(1, $terms->count()), 4),
                ];
            })
            ->sortByDesc('similarity_score')
            ->take($limit)
            ->values();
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
