<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('index_section_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('index_section_id')->constrained('index_sections')->cascadeOnDelete();
            $table->string('uid')->unique();
            $table->string('title');
            $table->string('title_normalized');
            $table->string('url')->unique();
            $table->json('metadata');
            $table->boolean('is_favorite')->default(false);
            $table->boolean('is_archived')->default(false);
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('index_section_items');
    }
};
