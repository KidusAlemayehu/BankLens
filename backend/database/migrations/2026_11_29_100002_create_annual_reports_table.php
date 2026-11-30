<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('annual_reports', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('bank_id')->constrained('banks')->cascadeOnDelete();
            $table->string('report_key', 96)->unique();
            $table->string('title');
            $table->string('financial_year_label', 32);
            $table->date('period_start');
            $table->date('period_end');
            $table->string('currency_code', 8);
            $table->string('unit_scale', 32)->default('thousands');
            $table->string('reporting_basis', 32)->default('bank_only');
            $table->string('audit_status', 32)->default('audited');
            $table->string('auditor_name')->nullable();
            $table->text('source_url');
            $table->string('local_path');
            $table->string('sha256', 64);
            $table->unsignedBigInteger('file_size_bytes')->default(0);
            $table->timestamp('downloaded_at')->nullable();
            $table->unsignedInteger('page_count')->default(0);
            $table->string('extraction_status', 32)->default('pending');
            $table->string('verification_status', 32)->default('pending_review');
            $table->timestamps();

            $table->unique(['bank_id', 'financial_year_label']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('annual_reports');
    }
};
