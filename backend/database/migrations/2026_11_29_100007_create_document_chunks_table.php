<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $dimensions = (int) config('gemini.embedding_dimensions', 768);

        Schema::create('document_chunks', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('bank_id')->constrained('banks')->cascadeOnDelete();
            $table->foreignId('annual_report_id')->constrained('annual_reports')->cascadeOnDelete();
            $table->string('financial_year_label', 32);
            $table->unsignedInteger('page_number');
            $table->string('section_title')->nullable();
            $table->unsignedInteger('chunk_index');
            $table->string('chunk_type', 24)->default('narrative');
            $table->text('content');
            $table->string('content_hash', 64);
            $table->string('embedding_model', 64)->nullable();
            $table->unsignedSmallInteger('embedding_dimension')->nullable();
            $table->json('metadata_json')->nullable();
            $table->timestamps();

            $table->unique(
                ['annual_report_id', 'page_number', 'chunk_index'],
                'dc_report_page_chunk_unique'
            );
            $table->index(['bank_id', 'financial_year_label']);
            $table->index(['content_hash', 'embedding_model']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('CREATE EXTENSION IF NOT EXISTS vector');
            DB::statement("ALTER TABLE document_chunks ADD COLUMN embedding vector({$dimensions})");
            DB::statement('CREATE INDEX document_chunks_embedding_hnsw_idx ON document_chunks USING hnsw (embedding vector_cosine_ops)');
        } else {
            Schema::table('document_chunks', function (Blueprint $table): void {
                $table->longText('embedding')->nullable();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('document_chunks');
    }
};
