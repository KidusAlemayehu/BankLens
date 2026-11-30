<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('banks', function (Blueprint $table): void {
            $table->id();
            $table->string('slug', 64)->unique();
            $table->string('name');
            $table->string('short_name', 64);
            $table->string('country', 64);
            $table->string('currency_code', 8);
            $table->unsignedTinyInteger('fiscal_year_end_month');
            $table->unsignedTinyInteger('fiscal_year_end_day');
            $table->string('website_url')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('banks');
    }
};
