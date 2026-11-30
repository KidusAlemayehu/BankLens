<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('report_pages', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('annual_report_id')->constrained('annual_reports')->cascadeOnDelete();
            $table->unsignedInteger('page_number');
            $table->longText('text_content')->nullable();
            $table->json('tables_json')->nullable();
            $table->string('extraction_method', 32)->default('pymupdf');
            $table->unsignedInteger('char_count')->default(0);
            $table->json('warnings_json')->nullable();
            $table->timestamps();

            $table->unique(['annual_report_id', 'page_number']);
            $table->index(['annual_report_id', 'char_count']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('report_pages');
    }
};
