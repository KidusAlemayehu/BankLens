<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('annual_reports', function (Blueprint $table): void {
            $table->string('source_type', 32)->default('seeded')->after('report_key');
            $table->foreignId('uploaded_by')->nullable()->after('source_type')->constrained('users')->nullOnDelete();
            $table->timestamp('uploaded_at')->nullable()->after('downloaded_at');
            $table->date('publication_date')->nullable()->after('period_end');
            $table->string('original_filename')->nullable()->after('local_path');
            $table->string('stored_filename')->nullable()->after('original_filename');
            $table->string('storage_disk', 32)->nullable()->after('stored_filename');
            $table->string('mime_type', 64)->nullable()->after('storage_disk');
            $table->text('description')->nullable()->after('auditor_name');
            $table->timestamp('indexed_at')->nullable()->after('verification_status');

            $table->date('period_start')->nullable()->change();
            $table->date('period_end')->nullable()->change();
            $table->string('financial_year_label', 32)->nullable()->change();
            $table->string('currency_code', 8)->nullable()->change();
            $table->text('source_url')->nullable()->change();
            $table->string('local_path')->nullable()->change();

            $table->index('sha256');
            $table->index('source_type');
        });

        // Allow multiple or exploratory uploaded reports per bank/year while keeping existing rows intact.
        Schema::table('annual_reports', function (Blueprint $table): void {
            $table->dropUnique(['bank_id', 'financial_year_label']);
        });

        // Mark all existing seeded reports cleanly without touching any seeded financial facts.
        DB::table('annual_reports')->whereNull('source_type')->orWhere('source_type', 'seeded')->update([
            'source_type' => 'seeded',
            'storage_disk' => 'data_root',
            'mime_type' => 'application/pdf',
        ]);
    }

    public function down(): void
    {
        Schema::table('annual_reports', function (Blueprint $table): void {
            $table->dropIndex(['sha256']);
            $table->dropIndex(['source_type']);
            $table->dropConstrainedForeignId('uploaded_by');
            $table->dropColumn([
                'source_type',
                'uploaded_at',
                'publication_date',
                'original_filename',
                'stored_filename',
                'storage_disk',
                'mime_type',
                'description',
                'indexed_at',
            ]);
        });
    }
};
