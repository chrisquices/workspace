<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('xai_generations', function (Blueprint $table) {
            $table->id();
            $table->string('uid')->unique();
            $table->foreignId('category_id')->constrained('categories');
            $table->string('type'); // image, video
            $table->string('status'); // pending, processing, succeeded, failed
            $table->text('prompt');
            $table->string('model')->nullable();
            $table->string('resolution')->nullable();
            $table->integer('n')->nullable();
            $table->integer('duration')->nullable();
            $table->string('provider_generation_id')->nullable();
            $table->string('result_url')->nullable();
            $table->text('result_content')->nullable();
            $table->json('result_metadata')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('xai_generations');
    }
};
