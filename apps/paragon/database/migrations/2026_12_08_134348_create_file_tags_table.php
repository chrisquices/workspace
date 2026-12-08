<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('file_tags', function (Blueprint $table): void {
            $table->foreignId('file_id')->constrained()->cascadeOnDelete();
            $table->foreignId('tag_id')->constrained()->cascadeOnDelete();
            $table->primary(['file_id', 'tag_id']);
            $table->index(['tag_id', 'file_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('file_tags');
    }
};
