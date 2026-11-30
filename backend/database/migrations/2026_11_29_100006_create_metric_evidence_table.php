<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('metric_evidence', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('financial_metric_id')->constrained('financial_metrics')->cascadeOnDelete();
            $table->foreignId('annual_report_id')->constrained('annual_reports')->cascadeOnDelete();
            $table->unsignedInteger('page_number');
            $table->string('table_name')->nullable();
            $table->string('original_label');
            $table->string('raw_value_text');
            $table->string('extraction_method', 32)->default('verified_manual');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['annual_report_id', 'page_number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('metric_evidence');
    }
};
