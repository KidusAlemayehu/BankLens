<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('financial_metrics', function (Blueprint $table): void {
            $table->date('period_start')->nullable()->change();
            $table->date('period_end')->nullable()->change();
            $table->string('financial_year_label', 32)->nullable()->change();
            $table->string('currency_code', 8)->nullable()->change();
            $table->string('unit_scale', 32)->default('thousands')->change();
            $table->string('reporting_basis', 32)->default('unknown')->change();
        });
    }

    public function down(): void
    {
        // Keep columns flexible
    }
};
