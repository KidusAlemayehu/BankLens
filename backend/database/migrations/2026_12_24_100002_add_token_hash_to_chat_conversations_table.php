<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Conversations created before this have no owner, so they stay stored but nobody can open them.
        Schema::table('chat_conversations', function (Blueprint $table): void {
            $table->string('token_hash', 64)->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('chat_conversations', function (Blueprint $table): void {
            $table->dropColumn('token_hash');
        });
    }
};
