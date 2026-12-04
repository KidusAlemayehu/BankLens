<?php

namespace App\Services\Rag;

use App\Models\DocumentChunk;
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
     * @param  array{bank_slug?: string|null, financial_year_label?: string|null, annual_report_id?: int|null}  $filters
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
     * @param  array{bank_slug?: string|null, financial_year_label?: string|null, annual_report_id?: int|null}  $filters
     * @return Collection<int, array<string, mixed>>
     */
    public function searchByVector(
        array $queryVector,
        string $model,
        int $dimensions,
        array $filters,
        int $limit
    ): Collection {
        if (DB::getDriverName() === 'pgsql') {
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

        // SQLite / test fallback: compute exact cosine similarity in PHP over stored JSON vectors.
        $query = DocumentChunk::query()
            ->with(['annualReport', 'bank'])
            ->whereNotNull('embedding')
            ->where('embedding_model', $model)
            ->where('embedding_dimension', $dimensions)
            ->whereHas('annualReport', function ($q): void {
                $q->where('verification_status', '!=', 'rejected')
                    ->where(function ($eligible): void {
                        $eligible->where('source_type', 'seeded')
                            ->orWhereNotNull('indexed_at');
                    });
            });

        if (! empty($filters['annual_report_id'])) {
            $query->where('annual_report_id', (int) $filters['annual_report_id']);
        }
        if (! empty($filters['financial_year_label'])) {
            $query->where('financial_year_label', $filters['financial_year_label']);
        }
        if (! empty($filters['bank_slug'])) {
            $slug = $filters['bank_slug'];
            $query->whereHas('bank', fn ($q) => $q->where('slug', $slug));
        }

        return $query->get()
            ->map(function (DocumentChunk $chunk) use ($queryVector): array {
                $vec = json_decode((string) $chunk->embedding, true);
                $score = is_array($vec) ? $this->cosineSimilarity($queryVector, $vec) : 0.0;

                return [
                    'id' => $chunk->id,
                    'annual_report_id' => $chunk->annual_report_id,
                    'page_number' => $chunk->page_number,
                    'section_title' => $chunk->section_title,
                    'chunk_type' => $chunk->chunk_type,
                    'content' => $chunk->content,
                    'financial_year_label' => $chunk->financial_year_label,
                    'report_key' => $chunk->annualReport->report_key,
                    'report_title' => $chunk->annualReport->title,
                    'currency_code' => $chunk->annualReport->currency_code,
                    'reporting_basis' => $chunk->annualReport->reporting_basis,
                    'bank_slug' => $chunk->bank->slug,
                    'bank_name' => $chunk->bank->name,
                    'similarity_score' => $score,
                ];
            })
            ->sortByDesc('similarity_score')
            ->take($limit)
            ->values();
    }

    /**
     * Lexical retrieval over indexed document_chunks (or report_pages if chunks are not yet created).
     *
     * @param  array{bank_slug?: string|null, financial_year_label?: string|null, annual_report_id?: int|null}  $filters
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
        $query->where('ar.verification_status', '!=', 'rejected')
            ->where(function ($q): void {
                $q->where('ar.source_type', 'seeded')
                    ->orWhereNotNull('ar.indexed_at');
            });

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

    /**
     * @param  array<int, float>  $a
     * @param  array<int, float>  $b
     */
    private function cosineSimilarity(array $a, array $b): float
    {
        $len = min(count($a), count($b));
        if ($len === 0) {
            return 0.0;
        }

        $dot = 0.0;
        $normA = 0.0;
        $normB = 0.0;
        for ($i = 0; $i < $len; $i++) {
            $va = (float) $a[$i];
            $vb = (float) $b[$i];
            $dot += $va * $vb;
            $normA += $va * $va;
            $normB += $vb * $vb;
        }

        if ($normA <= 0.0 || $normB <= 0.0) {
            return 0.0;
        }

        return round($dot / (sqrt($normA) * sqrt($normB)), 6);
    }
}
