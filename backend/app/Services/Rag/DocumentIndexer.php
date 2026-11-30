<?php

namespace App\Services\Rag;

use App\Models\AnnualReport;
use App\Models\DocumentChunk;
use App\Services\Rag\Contracts\EmbeddingProvider;
use Illuminate\Support\Facades\DB;

class DocumentIndexer
{
    public function __construct(
        private readonly DocumentChunker $chunker,
        private readonly EmbeddingProvider $embeddingProvider,
    ) {}

    /**
     * Chunk and optionally embed a report idempotently.
     *
     * @return array{chunks_total: int, chunks_embedded: int, chunks_skipped: int}
     */
    public function indexReport(AnnualReport $report, bool $generateEmbeddings = true, int $batchSize = 25): array
    {
        $chunks = $this->chunker->chunkReport($report);
        $model = $this->embeddingProvider->modelName();
        $dimensions = $this->embeddingProvider->dimensions();

        $persistedChunks = [];
        DB::transaction(function () use ($chunks, &$persistedChunks): void {
            foreach ($chunks as $chunkData) {
                $existing = DocumentChunk::where('annual_report_id', $chunkData['annual_report_id'])
                    ->where('page_number', $chunkData['page_number'])
                    ->where('chunk_index', $chunkData['chunk_index'])
                    ->first();

                if ($existing !== null && $existing->content_hash === $chunkData['content_hash']) {
                    $persistedChunks[] = $existing;
                    continue;
                }

                $persistedChunks[] = DocumentChunk::updateOrCreate(
                    [
                        'annual_report_id' => $chunkData['annual_report_id'],
                        'page_number' => $chunkData['page_number'],
                        'chunk_index' => $chunkData['chunk_index'],
                    ],
                    [
                        ...$chunkData,
                        // Reset stale vector if chunk content changed.
                        'embedding_model' => null,
                        'embedding_dimension' => null,
                        'embedding' => null,
                    ]
                );
            }
        });

        $embedded = 0;
        $skipped = 0;

        if (! $generateEmbeddings) {
            return [
                'chunks_total' => count($persistedChunks),
                'chunks_embedded' => 0,
                'chunks_skipped' => count($persistedChunks),
            ];
        }

        $pending = [];
        foreach ($persistedChunks as $chunk) {
            $alreadyEmbedded = $chunk->embedding !== null
                && $chunk->embedding_model === $model
                && (int) $chunk->embedding_dimension === $dimensions;

            if ($alreadyEmbedded) {
                $skipped++;
                continue;
            }
            $pending[] = $chunk;
        }

        foreach (array_chunk($pending, max(1, $batchSize)) as $batch) {
            $texts = array_map(static fn (DocumentChunk $c): string => $c->content, $batch);
            $vectors = $this->embeddingProvider->embedBatch($texts, $dimensions);

            foreach ($batch as $idx => $chunk) {
                $vector = $vectors[$idx] ?? null;
                if (! is_array($vector) || count($vector) !== $dimensions) {
                    continue;
                }

                $this->persistVector($chunk, $vector, $model, $dimensions);
                $embedded++;
            }
        }

        return [
            'chunks_total' => count($persistedChunks),
            'chunks_embedded' => $embedded,
            'chunks_skipped' => $skipped,
        ];
    }

    /**
     * @param  array<int, float>  $vector
     */
    private function persistVector(DocumentChunk $chunk, array $vector, string $model, int $dimensions): void
    {
        if (DB::getDriverName() === 'pgsql') {
            $literal = '[' . implode(',', array_map(static fn (float $v): string => sprintf('%.8F', $v), $vector)) . ']';
            DB::update(
                'UPDATE document_chunks SET embedding = ?::vector, embedding_model = ?, embedding_dimension = ?, updated_at = NOW() WHERE id = ?',
                [$literal, $model, $dimensions, $chunk->id]
            );
            return;
        }

        $chunk->update([
            'embedding' => json_encode($vector),
            'embedding_model' => $model,
            'embedding_dimension' => $dimensions,
        ]);
    }
}
