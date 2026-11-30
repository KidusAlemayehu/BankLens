<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('metric_definitions', function (Blueprint $table): void {
            $table->id();
            $table->string('code', 64)->unique();
            $table->string('name');
            $table->string('category', 32);
            $table->string('unit_type', 24);
            $table->text('formula_description')->nullable();
            $table->text('definition_notes')->nullable();
            $table->boolean('is_derived')->default(false);
            $table->boolean('higher_is_better')->nullable();
            $table->unsignedSmallInteger('display_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('metric_definitions');
    }
};
