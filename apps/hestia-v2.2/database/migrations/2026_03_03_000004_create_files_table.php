<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('files', function (Blueprint $table) {
            $table->id();
            $table->string('uid')->unique();
            $table->foreignId('category_id')->constrained()->cascadeOnDelete();
            $table->foreignId('parent_id')->nullable();
            $table->string('name');
            $table->string('slug');
            $table->string('extension')->nullable();
            $table->string('path');
            $table->string('mime_type')->nullable();
            $table->integer('size');
            $table->json('metadata')->nullable();
            $table->boolean('is_folder')->default(true);
            $table->boolean('is_favorite')->default(false);
            $table->boolean('allow_thumb_regeneration')->default(true);
            $table->timestamps();
            $table->softDeletes();pa

            $table->unique(['category_id', 'path']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('files');
    }
};
