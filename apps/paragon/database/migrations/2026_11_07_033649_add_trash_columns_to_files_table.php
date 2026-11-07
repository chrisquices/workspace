<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('files', function (Blueprint $table) {
            $table->softDeletes();
            $table->uuid('trash_root_uid')->nullable();
            $table->index(['user_id', 'deleted_at', 'trash_root_uid']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('files', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'deleted_at', 'trash_root_uid']);
            $table->dropColumn('trash_root_uid');
            $table->dropSoftDeletes();
        });
    }
};
