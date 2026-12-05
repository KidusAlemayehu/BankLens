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
            $table->timestamp('published_at')->nullable();
            $table->foreignId('published_by')->nullable()->constrained('users')->nullOnDelete();
        });

        // Uploads that guests can already read stay public; everything else now needs a reviewer to publish it.
        DB::table('annual_reports')
            ->where('source_type', '!=', 'seeded')
            ->where('verification_status', 'verified')
            ->whereNotNull('indexed_at')
            ->update(['published_at' => now()]);
    }

    public function down(): void
    {
        Schema::table('annual_reports', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('published_by');
            $table->dropColumn('published_at');
        });
    }
};
