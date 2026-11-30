<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('financial_metrics', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('bank_id')->constrained('banks')->cascadeOnDelete();
            $table->foreignId('annual_report_id')->constrained('annual_reports')->cascadeOnDelete();
            $table->foreignId('metric_definition_id')->constrained('metric_definitions')->cascadeOnDelete();
            $table->date('period_start');
            $table->date('period_end');
            $table->string('financial_year_label', 32);
            $table->decimal('value_numeric', 22, 4);
            $table->string('currency_code', 8);
            $table->string('unit_scale', 32);
            $table->string('reporting_basis', 32);
            $table->string('value_type', 24)->default('reported');
            $table->string('figure_nature', 32)->default('current');
            $table->string('verification_status', 32)->default('pending_review');
            $table->timestamp('verified_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(
                ['annual_report_id', 'metric_definition_id', 'figure_nature', 'reporting_basis'],
                'fm_report_metric_nature_basis_unique'
            );
            $table->index(['bank_id', 'financial_year_label']);
            $table->index(['metric_definition_id', 'verification_status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('financial_metrics');
    }
};
